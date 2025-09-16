import { Connection, Keypair, PublicKey, VersionedTransaction } from '@solana/web3.js';
import BN from 'bn.js';
import { Raydium, TxVersion } from '@raydium-io/raydium-sdk-v2';

export type BuildLaunchLabTxInput = {
  connection: Connection;
  ownerPublicKey: PublicKey;
  signAllTransactions: (txs: VersionedTransaction[] | any[]) => Promise<any[]>;
  platformId: PublicKey;
  configId: PublicKey;
  name: string;
  symbol: string;
  uri: string;
  decimals?: number; // default 6
  supply: BN;
  totalSellA: BN;
  totalFundRaisingB: BN;
  initialBuyLamports?: BN; // optional initial buy amount in lamports of token B (e.g., SOL)
};

export async function buildLaunchLabTx(input: BuildLaunchLabTxInput) {
  const {
    connection,
    ownerPublicKey,
    signAllTransactions,
    platformId,
    configId,
    name,
    symbol,
    uri,
    decimals = 6,
    supply,
    totalSellA,
    totalFundRaisingB,
    initialBuyLamports,
  } = input;

  const raydium = await Raydium.load({
    owner: ownerPublicKey,
    connection,
    cluster: 'mainnet',
    signAllTransactions: async (txs: any[]) => signAllTransactions(txs),
  });

  const baseMintKeypair = Keypair.generate();

  const result = await raydium.launchpad.createLaunchpad({
    mintA: baseMintKeypair.publicKey,
    platformId,
    configId,
    name,
    symbol,
    uri,
    decimals,
    mintBDecimals: 9,
    migrateType: 'amm',
    supply,
    totalSellA,
    totalFundRaisingB,
    totalLockedAmount: new BN(0),
    cliffPeriod: new BN(0),
    unlockPeriod: new BN(0),
    feePayer: ownerPublicKey,
    buyAmount: initialBuyLamports ?? new BN(0),
    txVersion: TxVersion.V0,
    checkCreateATAOwner: true,
    extraSigners: [baseMintKeypair],
  });

  const { txIds, signedTxs } = await result.execute();

  // expose data for caller
  const anyResult: any = result as any;
  const address = anyResult.address;
  const poolId: PublicKey | undefined = address?.poolId;

  return { signedTxs, txIds, baseMint: baseMintKeypair.publicKey, poolId };
}


