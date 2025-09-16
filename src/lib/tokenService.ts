import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, getAccount } from '@solana/spl-token';
import type { TokenData, TokenPair, DexScreenerResponse, JupiterPriceResponse } from '@/types/token';
import Env from '@/envConfig';

export const SOLANA_RPC_URL = Env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

export const connection = new Connection(SOLANA_RPC_URL, 'confirmed');

export const fetchTokenList = async (): Promise<TokenData[]> => {
  try {
    // Prefer CDN to avoid 403/CORS
    const response = await fetch('https://cdn.jup.ag/strict-token-list.json', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.ok) {
      const tokens = await response.json();
      return tokens;
    }
  } catch {}
  try {
    const response = await fetch('https://token.jup.ag/strict', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.ok) {
      const tokens = await response.json();
      return tokens;
    }
  } catch {}
  return [];
};

/**
 * @param query - 'symbol' | 'name' | 'mint' | 'mints';
 */
export async function getTokenDataByAddress(mint: string): Promise<TokenData | undefined> {
  if (!mint) return undefined;
  // Try to resolve from strict list first (CDN), then fallback endpoint
  try {
    const list = await fetchTokenList();
    const found = list.find((t: TokenData) => t.address === mint);
    if (found) return found;
  } catch {}
  try {
    const response = await fetch(`https://tokens.jup.ag/token/${mint}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.ok) {
      const token: TokenData = await response.json();
      return token;
    }
  } catch {}
  return undefined;
}


export async function getTokenAddressFromTicker(ticker: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://api.dexscreener.com/latest/dex/search?q=${ticker}`,
    );
    const data: DexScreenerResponse = await response.json();

    if (!data.pairs || data.pairs.length === 0) {
      return null;
    }

    let solanaPairs = data.pairs
      .filter((pair: TokenPair) => pair.chainId === "solana")
      .sort((a: TokenPair, b: TokenPair) => (b.fdv || 0) - (a.fdv || 0));

    solanaPairs = solanaPairs.filter(
      (pair: TokenPair) =>
        pair.baseToken.symbol.toLowerCase() === ticker.toLowerCase(),
    );
    return solanaPairs[0]?.baseToken.address || null;
  } catch (error) {
    return null;
  }
}

export const getSolBalance = async (publicKey: string): Promise<number> => {
  try {
    const balance = await connection.getBalance(new PublicKey(publicKey));
    return balance / LAMPORTS_PER_SOL;
  } catch (error) {
    return 0;
  }
};

export const getTokenBalance = async (walletAddress: string, tokenMintAddress: string): Promise<number> => {
  try {
    const walletPublicKey = new PublicKey(walletAddress);
    const tokenMintPublicKey = new PublicKey(tokenMintAddress);
    
    const tokenAccount = await getAssociatedTokenAddress(
      tokenMintPublicKey,
      walletPublicKey
    );
    
    const accountInfo = await getAccount(connection, tokenAccount);
    return Number(accountInfo.amount);
  } catch (error) {
    return 0;
  }
};

export const getTokenAccounts = async (publicKey: string): Promise<any[]> => {
  try {
    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(
      new PublicKey(publicKey),
      { programId: TOKEN_PROGRAM_ID }
    );
    return tokenAccounts.value;
  } catch (error) {
    return [];
  }
};


export const getTokenPrices = async (tokenAddresses: string[]): Promise<JupiterPriceResponse> => {
  const ids = tokenAddresses.join(',');
  // Jupiter Price API v6 (CORS-friendly)
  try {
    const response = await fetch(`https://price.jup.ag/v6/price?ids=${encodeURIComponent(ids)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.ok) {
      const json = await response.json();
      const data = json?.data || {};
      const prices: Record<string, number> = {};
      for (const k in data) {
        const p = data[k]?.price;
        if (typeof p === 'number') prices[k] = p;
      }
      return { prices };
    }
  } catch {}
  // Fallback to older endpoint if needed
  try {
    const response = await fetch(`https://quote-api.jup.ag/v6/price?ids=${encodeURIComponent(ids)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.ok) {
      const json = await response.json();
      const data = json?.data || {};
      const prices: Record<string, number> = {};
      for (const k in data) {
        const p = data[k]?.price;
        if (typeof p === 'number') prices[k] = p;
      }
      return { prices };
    }
  } catch {}
  return { prices: {} };
};
