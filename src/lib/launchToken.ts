import { PublicKey, SystemProgram, Transaction, Connection, Keypair } from '@solana/web3.js';
import {
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  createInitializeMint2Instruction,
  getMinimumBalanceForRentExemptMint,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddress,
  createMintToInstruction,
  createSetAuthorityInstruction,
  AuthorityType,
} from '@solana/spl-token';
import {
  PROGRAM_ID as MPL_METADATA_PROGRAM_ID,
  createCreateMetadataAccountV3Instruction,
  findMetadataPda,
} from '@metaplex-foundation/mpl-token-metadata';

export type LaunchMemeTokenInput = {
  connection: Connection;
  walletPublicKey: PublicKey;
  signTransaction: (tx: Transaction) => Promise<Transaction>;
  name: string;
  symbol: string;
  description?: string;
  imageUri?: string;
  decimals?: number; // default 9
  initialSupply: string; // in whole tokens, e.g. "1000000"
  createMetadata?: boolean; // default true
  renounceAuthorities?: boolean; // default true (set mint + freeze authority to null after mint)
};

export type LaunchMemeTokenResult = {
  mintAddress: PublicKey;
  ataAddress: PublicKey;
  signature: string;
  metadataAddress?: PublicKey;
};

function toAmountBigInt(supply: string, decimals: number): bigint {
  const [whole, frac = ''] = supply.split('.');
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals);
  return BigInt(whole || '0') * BigInt(10) ** BigInt(decimals) + BigInt(fracPadded || '0');
}

export async function launchMemeToken(input: LaunchMemeTokenInput): Promise<LaunchMemeTokenResult> {
  const {
    connection,
    walletPublicKey,
    signTransaction,
    name,
    symbol,
    imageUri,
    decimals = 9,
    initialSupply,
    createMetadata = true,
    renounceAuthorities = true,
  } = input;

  const mintKeypair = Keypair.generate();
  const mintPubkey = mintKeypair.publicKey;

  const lamportsForMint = await getMinimumBalanceForRentExemptMint(connection);
  const ataAddress = await getAssociatedTokenAddress(mintPubkey, walletPublicKey);

  const instructions = [] as Array<any>;
  const signers = [mintKeypair];

  // 1) Create mint account
  instructions.push(
    SystemProgram.createAccount({
      fromPubkey: walletPublicKey,
      newAccountPubkey: mintPubkey,
      space: MINT_SIZE,
      lamports: lamportsForMint,
      programId: TOKEN_PROGRAM_ID,
    })
  );

  // 2) Initialize mint with wallet as mint and freeze authority
  instructions.push(
    createInitializeMint2Instruction(
      mintPubkey,
      decimals,
      walletPublicKey,
      walletPublicKey,
      TOKEN_PROGRAM_ID,
    )
  );

  // 3) Create ATA for wallet
  instructions.push(
    createAssociatedTokenAccountInstruction(
      walletPublicKey, // payer
      ataAddress, // ata
      walletPublicKey, // owner
      mintPubkey,
    )
  );

  // 4) Mint initial supply
  const amount = toAmountBigInt(initialSupply, decimals);
  if (amount > 0n) {
    instructions.push(
      createMintToInstruction(
        mintPubkey,
        ataAddress,
        walletPublicKey,
        amount,
      )
    );
  }

  // 5) Create metadata (optional)
  let metadataAddress: PublicKey | undefined;
  if (createMetadata) {
    metadataAddress = findMetadataPda({ mint: mintPubkey });
    const dataV2 = {
      name: name.slice(0, 32),
      symbol: symbol.slice(0, 10),
      uri: (imageUri || '').slice(0, 200), // NOTE: should point to JSON; temporary fallback
      sellerFeeBasisPoints: 0,
      creators: null,
      collection: null,
      uses: null,
    };
    instructions.push(
      createCreateMetadataAccountV3Instruction(
        {
          metadata: metadataAddress,
          mint: mintPubkey,
          mintAuthority: walletPublicKey,
          payer: walletPublicKey,
          updateAuthority: walletPublicKey,
        },
        {
          createMetadataAccountArgsV3: {
            data: dataV2,
            isMutable: true,
            collectionDetails: null,
          },
        },
      )
    );
  }

  // 6) Optionally renounce mint and freeze authorities
  if (renounceAuthorities) {
    // Set mint authority to null
    instructions.push(
      createSetAuthorityInstruction(
        mintPubkey,
        walletPublicKey,
        AuthorityType.MintTokens,
        null,
      )
    );
    // Set freeze authority to null
    instructions.push(
      createSetAuthorityInstruction(
        mintPubkey,
        walletPublicKey,
        AuthorityType.FreezeAccount,
        null,
      )
    );
  }

  const tx = new Transaction();
  tx.add(...instructions);
  tx.feePayer = walletPublicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  // Partially sign with the new mint keypair
  tx.partialSign(...signers);

  const signed = await signTransaction(tx);
  const sig = await connection.sendRawTransaction(signed.serialize());
  await connection.confirmTransaction(sig, 'confirmed');

  return {
    mintAddress: mintPubkey,
    ataAddress,
    signature: sig,
    metadataAddress,
  };
}


