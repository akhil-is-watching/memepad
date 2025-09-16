import { Connection, PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Transaction, TransactionInstruction, Keypair } from '@solana/web3.js';
import { NATIVE_MINT, TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, createSyncNativeInstruction, getAssociatedTokenAddress } from '@solana/spl-token';
import BN from 'bn.js';

// Raydium LaunchLab (Launchpad) mainnet program IDs
export const LAUNCHPAD_PROGRAM_ID = new PublicKey('LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj');

// Provided platform/config accounts
export const DEFAULT_PLATFORM_ID = new PublicKey('E3iDk37kR8TpgidfmgdeZVKLXreNYhHSAFi8yebvcBFT');
export const DEFAULT_CONFIG_ID = new PublicKey('6s1xP3hpbAfFoNtUNF8mfHsjr2Bd97JxFJRWLbL6aHuX');

// Seeds and PDA helpers (mirrors Raydium SDK pda.ts)
const AUTH_SEED = Buffer.from('vault_auth_seed', 'utf8');
const POOL_SEED = Buffer.from('pool', 'utf8');
const POOL_VAULT_SEED = Buffer.from('pool_vault', 'utf8');

function findProgramAddress(seeds: Buffer[], programId: PublicKey): { publicKey: PublicKey; nonce: number } {
  const [publicKey, nonce] = PublicKey.findProgramAddressSync(seeds, programId);
  return { publicKey, nonce };
}

function getPdaLaunchpadAuth(programId: PublicKey): PublicKey {
  return findProgramAddress([AUTH_SEED], programId).publicKey;
}

function getPdaLaunchpadPoolId(programId: PublicKey, mintA: PublicKey, mintB: PublicKey): PublicKey {
  return findProgramAddress([POOL_SEED, mintA.toBuffer(), mintB.toBuffer()], programId).publicKey;
}

function getPdaLaunchpadVaultId(programId: PublicKey, poolId: PublicKey, mint: PublicKey): PublicKey {
  return findProgramAddress([POOL_VAULT_SEED, poolId.toBuffer(), mint.toBuffer()], programId).publicKey;
}

function getPdaCpiEvent(programId: PublicKey): PublicKey {
  return findProgramAddress([Buffer.from('__event_authority', 'utf8')], programId).publicKey;
}

function getPdaPlatformVault(programId: PublicKey, platformId: PublicKey, mintB: PublicKey): PublicKey {
  return findProgramAddress([platformId.toBuffer(), mintB.toBuffer()], programId).publicKey;
}
function getPdaCreatorVault(programId: PublicKey, creator: PublicKey, mintB: PublicKey): PublicKey {
  return findProgramAddress([creator.toBuffer(), mintB.toBuffer()], programId).publicKey;
}

// Anchor discriminator for initializeV2 (from SDK instrument.ts)
const INIT_V2_8BYTES = Buffer.from([67, 153, 175, 39, 218, 16, 38, 32]);
const BUY_EXACT_IN_8BYTES = Buffer.from([250, 234, 13, 123, 213, 156, 19, 236]);

function encodeStr(s: string): Buffer {
  const b = Buffer.from(s, 'utf8');
  const len = Buffer.alloc(4);
  len.writeUInt32LE(b.length, 0);
  return Buffer.concat([len, b]);
}

function encodeU8(n: number): Buffer {
  const b = Buffer.alloc(1);
  b.writeUInt8(n, 0);
  return b;
}

function encodeU64LE(n: BN | bigint | number | string): Buffer {
  const bn = BN.isBN(n) ? (n as BN) : new BN(n.toString());
  return bn.toArrayLike(Buffer, 'le', 8);
}

export type LaunchLabCreateParams = {
  connection: Connection;
  walletPublicKey: PublicKey;
  signTransaction: (tx: Transaction) => Promise<Transaction>;

  // Token A to be created by LaunchLab
  name: string;
  symbol: string;
  uri: string; // JSON metadata URI (recommended)
  decimals?: number; // default 6 per SDK

  // Bonding curve and raise params (ConstantCurve defaults)
  supply: BN; // total supply (token A base units)
  totalSellA: BN; // amount of A allocated for sale
  totalFundRaisingB: BN; // target raise in token B base units (e.g., lamports)
  migrateType?: 'amm' | 'cpmm'; // default 'amm'
  cpmmCreatorFeeOn?: 0 | 1; // 0=OnlyTokenB, 1=BothToken

  // Configs
  programId?: PublicKey; // default LAUNCHPAD_PROGRAM_ID
  platformId?: PublicKey; // default DEFAULT_PLATFORM_ID
  configId?: PublicKey; // default DEFAULT_CONFIG_ID (must match quote mint + curve)
  mintB?: PublicKey; // default NATIVE_MINT (WSOL)
};

export type LaunchLabCreateResult = {
  mintA: PublicKey;
  poolId: PublicKey;
  signature: string;
};

export async function createLaunchLabToken(params: LaunchLabCreateParams): Promise<LaunchLabCreateResult> {
  const {
    connection,
    walletPublicKey,
    signTransaction,
    name,
    symbol,
    uri,
    decimals = 6,
    supply,
    totalSellA,
    totalFundRaisingB,
    migrateType = 'amm',
    cpmmCreatorFeeOn = 0,
    programId = LAUNCHPAD_PROGRAM_ID,
    platformId = DEFAULT_PLATFORM_ID,
    configId = DEFAULT_CONFIG_ID,
    mintB = NATIVE_MINT,
  } = params;

  // Generate the new mint keypair (will be created by the LaunchLab program via CPI)
  const mintAKeypair = Keypair.generate();
  const mintA = mintAKeypair.publicKey;

  const poolId = getPdaLaunchpadPoolId(programId, mintA, mintB);
  const vaultA = getPdaLaunchpadVaultId(programId, poolId, mintA);
  const vaultB = getPdaLaunchpadVaultId(programId, poolId, mintB);
  const auth = getPdaLaunchpadAuth(programId);

  // Metadata PDA for mintA
  // Metaplex token metadata program (mainnet)
  const METADATA_PROGRAM_ID = new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s');
  const [metadataId] = PublicKey.findProgramAddressSync(
    [Buffer.from('metadata'), METADATA_PROGRAM_ID.toBuffer(), mintA.toBuffer()],
    METADATA_PROGRAM_ID,
  );

  // Build instruction data buffers per SDK layout
  const data1 = Buffer.concat([encodeU8(decimals), encodeStr(name), encodeStr(symbol), encodeStr(uri || 'https://')]);

  // Fetch curveType from config account to choose correct data2 layout
  const cfgAcc = await connection.getAccountInfo(configId);
  if (!cfgAcc) throw new Error('LaunchLab config not found');
  const curveType = cfgAcc.data[16]; // u8 at offset 16 per layout

  let data2: Buffer;
  if (curveType === 0) {
    // ConstantCurve: include totalSellA
    data2 = Buffer.concat([
      encodeU8(0),
      encodeU64LE(supply),
      encodeU64LE(totalSellA),
      encodeU64LE(totalFundRaisingB),
      encodeU8(migrateType === 'amm' ? 0 : 1),
    ]);
  } else if (curveType === 1) {
    // FixedCurve: no totalSellA
    data2 = Buffer.concat([
      encodeU8(1),
      encodeU64LE(supply),
      encodeU64LE(totalFundRaisingB),
      encodeU8(migrateType === 'amm' ? 0 : 1),
    ]);
  } else {
    // LinearCurve: no totalSellA
    data2 = Buffer.concat([
      encodeU8(2),
      encodeU64LE(supply),
      encodeU64LE(totalFundRaisingB),
      encodeU8(migrateType === 'amm' ? 0 : 1),
    ]);
  }

  // totalLockedAmount=0, cliff=0, unlock=0, cpmmCreatorFeeOn
  const data3 = Buffer.concat([
    encodeU64LE(0),
    encodeU64LE(0),
    encodeU64LE(0),
    encodeU8(cpmmCreatorFeeOn),
  ]);

  const data = Buffer.concat([INIT_V2_8BYTES, data1, data2, data3]);

  const keys = [
    // payer, creator
    { pubkey: walletPublicKey, isSigner: true, isWritable: true },
    { pubkey: walletPublicKey, isSigner: false, isWritable: false },
    // config, platform, auth, pool
    { pubkey: configId, isSigner: false, isWritable: false },
    { pubkey: platformId, isSigner: false, isWritable: false },
    { pubkey: auth, isSigner: false, isWritable: false },
    { pubkey: poolId, isSigner: false, isWritable: true },
    // mintA (signer), mintB, vaults, metadata
    { pubkey: mintA, isSigner: true, isWritable: true },
    { pubkey: mintB, isSigner: false, isWritable: false },
    { pubkey: vaultA, isSigner: false, isWritable: true },
    { pubkey: vaultB, isSigner: false, isWritable: true },
    { pubkey: metadataId, isSigner: false, isWritable: true },
    // programs/sysvars
    { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: METADATA_PROGRAM_ID, isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    { pubkey: getPdaCpiEvent(programId), isSigner: false, isWritable: false },
    { pubkey: programId, isSigner: false, isWritable: false },
  ];

  const ix = new TransactionInstruction({ keys, programId, data });

  const tx = new Transaction();
  // Only initialize in this tx; buy can be a separate flow to avoid curve panics
  tx.add(ix);
  tx.feePayer = walletPublicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  // Sign with the new mintA as required by program
  tx.partialSign(mintAKeypair);
  const signed = await signTransaction(tx);
  const sig = await connection.sendRawTransaction(signed.serialize());
  await connection.confirmTransaction(sig, 'confirmed');

  return { mintA, poolId, signature: sig };
}


