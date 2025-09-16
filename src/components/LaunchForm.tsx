import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Upload, Rocket } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { connection as defaultConnection } from '@/lib/tokenService';
import { createLaunchLabToken } from '@/lib/raydiumLaunchLab';
import { buildLaunchLabTx } from '@/lib/raydiumSdkBuilder';
import BN from 'bn.js';

interface LaunchFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const LaunchForm: React.FC<LaunchFormProps> = ({ open, onOpenChange }) => {
  const { toast } = useToast();
  const { publicKey, signTransaction, signAllTransactions } = useWallet();
  const [formData, setFormData] = useState({
    name: '',
    symbol: '',
    description: '',
    initialSupply: '',
    imageUrl: '',
    initialBuySol: '0.1',
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toLamportsBN = (solStr: string): BN => {
    const s = (solStr || '').trim();
    if (!s) return new BN(0);
    const [intPart, fracPartRaw] = s.split('.');
    const intBn = new BN(intPart || '0');
    const frac = (fracPartRaw || '').slice(0, 9);
    const fracPadded = (frac || '').padEnd(9, '0');
    const fracBn = new BN(fracPadded || '0');
    return intBn.mul(new BN(1_000_000_000)).add(fracBn);
  };

  const handleLaunch = async () => {
    if (!formData.name || !formData.symbol || !formData.description || !formData.initialSupply) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }
    if (!publicKey || !signTransaction) {
      toast({
        title: "Wallet not connected",
        description: "Connect a wallet to launch your token.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    
    try {
      if (typeof signAllTransactions === 'function') {
        // Use SDK to build tx, then send ourselves (no SDK send)
        let supply = new BN(10).pow(new BN(6)).mul(new BN(formData.initialSupply || '0'));
        const minSupply = new BN('1000000000000000'); // 1e15 (1B tokens @ 6 decimals)
        if (supply.lt(minSupply)) supply = minSupply;
        let totalSellA = supply.mul(new BN(8)).div(new BN(10)); // 80%
        const minSell = new BN('800000000000000'); // 8e14
        if (totalSellA.lt(minSell)) totalSellA = minSell;
        if (totalSellA.gt(supply)) totalSellA = supply;
        let totalFundRaisingB = new BN(10).mul(new BN(1_000_000_000)); // 10 SOL
        let initialBuyLamports = toLamportsBN(formData.initialBuySol || '0.1');
        if (initialBuyLamports.isZero()) initialBuyLamports = new BN(100_000_000); // 0.1 SOL minimum
        let buildResult;
        try {
          buildResult = await buildLaunchLabTx({
            connection: defaultConnection,
            ownerPublicKey: publicKey,
            signAllTransactions: (txs: any[]) => signAllTransactions!(txs as any),
            platformId: new PublicKey('E3iDk37kR8TpgidfmgdeZVKLXreNYhHSAFi8yebvcBFT'),
            configId: new PublicKey('6s1xP3hpbAfFoNtUNF8mfHsjr2Bd97JxFJRWLbL6aHuX'),
            name: formData.name,
            symbol: formData.symbol,
            uri: formData.imageUrl || 'https://',
            decimals: 6,
            supply,
            totalSellA,
            totalFundRaisingB,
            initialBuyLamports,
          });
        } catch (err: any) {
          const msg = String(err?.message || err || '');
          if (msg.includes('lt min fund raising')) {
            // Retry with known min for this config (85 SOL)
            totalFundRaisingB = new BN(85).mul(new BN(1_000_000_000));
            buildResult = await buildLaunchLabTx({
              connection: defaultConnection,
              ownerPublicKey: publicKey,
              signAllTransactions: (txs: any[]) => signAllTransactions!(txs as any),
              platformId: new PublicKey('E3iDk37kR8TpgidfmgdeZVKLXreNYhHSAFi8yebvcBFT'),
              configId: new PublicKey('6s1xP3hpbAfFoNtUNF8mfHsjr2Bd97JxFJRWLbL6aHuX'),
              name: formData.name,
              symbol: formData.symbol,
              uri: formData.imageUrl || 'https://',
              decimals: 6,
              supply,
              totalSellA,
              totalFundRaisingB,
              initialBuyLamports,
            });
            toast({
              title: 'Adjusted Fundraising Target',
              description: 'Config requires a higher minimum. Retried with 85 SOL.',
            });
          } else {
            throw err;
          }
        }
        const { signedTxs, baseMint, poolId } = buildResult;
        const sig = await defaultConnection.sendRawTransaction(signedTxs[0].serialize());
        await defaultConnection.confirmTransaction(sig, 'confirmed');
        toast({
          title: "Token Launched Successfully! 🚀",
          description: `${formData.name} (${formData.symbol}) created on LaunchLab. Mint: ${baseMint.toBase58()}`,
        });
      } else {
        // Fallback: pure raw initialize only (may require separate buy step)
        let result;
        try {
          result = await createLaunchLabToken({
            connection: defaultConnection,
            walletPublicKey: publicKey,
            signTransaction: async (tx) => {
              const signed = await signTransaction(tx);
              return signed;
            },
            name: formData.name,
            symbol: formData.symbol,
            uri: formData.imageUrl || 'https://',
            decimals: 6,
            supply: new BN(10).pow(new BN(6)).mul(new BN(formData.initialSupply || '0')),
            totalSellA: new BN(10).pow(new BN(6)).mul(new BN(formData.initialSupply || '0')).mul(new BN(8)).div(new BN(10)),
            totalFundRaisingB: new BN(10).mul(new BN(1_000_000_000)),
            migrateType: 'amm',
            cpmmCreatorFeeOn: 0,
          });
        } catch (err: any) {
          const msg = String(err?.message || err || '');
          if (msg.includes('lt min fund raising')) {
            result = await createLaunchLabToken({
              connection: defaultConnection,
              walletPublicKey: publicKey,
              signTransaction: async (tx) => {
                const signed = await signTransaction(tx);
                return signed;
              },
              name: formData.name,
              symbol: formData.symbol,
              uri: formData.imageUrl || 'https://',
              decimals: 6,
              supply: new BN(10).pow(new BN(6)).mul(new BN(formData.initialSupply || '0')),
              totalSellA: new BN(10).pow(new BN(6)).mul(new BN(formData.initialSupply || '0')).mul(new BN(8)).div(new BN(10)),
              totalFundRaisingB: new BN(85).mul(new BN(1_000_000_000)),
              migrateType: 'amm',
              cpmmCreatorFeeOn: 0,
            });
            toast({
              title: 'Adjusted Fundraising Target',
              description: 'Config requires a higher minimum. Retried with 85 SOL.',
            });
          } else {
            throw err;
          }
        }
        toast({
          title: "Token Initialized on LaunchLab",
          description: `${formData.name} (${formData.symbol}) pool: ${result.poolId.toBase58()}`,
        });
      }
      
      
      onOpenChange(false);
      setFormData({ name: '', symbol: '', description: '', initialSupply: '', imageUrl: '' });
    } catch (error: any) {
      console.error('Launch error:', error);
      toast({
        title: "Launch Failed",
        description: String(error?.message || error || 'Failed to launch token.'),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl bg-gradient-primary bg-clip-text text-transparent">
            Launch Your Meme Coin
          </DialogTitle>
          <DialogDescription>
            Fill in the details below to create your SPL token on Solana.
          </DialogDescription>
        </DialogHeader>
        
        <Card>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Token Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Doge Moon"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                />
              </div>
              
              <div>
                <Label htmlFor="symbol">Token Symbol *</Label>
                <Input
                  id="symbol"
                  placeholder="e.g., DOGM"
                  value={formData.symbol}
                  onChange={(e) => handleInputChange('symbol', e.target.value.toUpperCase())}
                  maxLength={10}
                />
              </div>
            </div>
            
            <div>
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                placeholder="Tell the world about your meme coin..."
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                rows={4}
              />
            </div>
            
            <div>
              <Label htmlFor="supply">Initial Supply *</Label>
              <Input
                id="supply"
                type="number"
                placeholder="1000000"
                value={formData.initialSupply}
                onChange={(e) => handleInputChange('initialSupply', e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="initialBuy">Initial Buy (SOL)</Label>
              <Input
                id="initialBuy"
                type="number"
                step="0.000000001"
                min="0"
                placeholder="0.1"
                value={formData.initialBuySol}
                onChange={(e) => handleInputChange('initialBuySol', e.target.value)}
              />
            </div>
            
            <div>
              <Label htmlFor="image">Token Image URL</Label>
              <div className="flex space-x-2">
                <Input
                  id="image"
                  placeholder="https://example.com/image.png"
                  value={formData.imageUrl}
                  onChange={(e) => handleInputChange('imageUrl', e.target.value)}
                />
                <Button variant="outline" size="icon">
                  <Upload className="h-4 w-4" />
                </Button>
              </div>
            </div>
            
            {formData.imageUrl && (
              <div className="border rounded-lg p-4">
                <Label>Preview</Label>
                <img 
                  src={formData.imageUrl} 
                  alt="Token preview" 
                  className="w-24 h-24 object-cover rounded-lg mx-auto mt-2"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            )}
            
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <h4 className="font-semibold">Launch Summary</h4>
              <div className="text-sm space-y-1">
                <p>• Platform Fee: 1 SOL</p>
                <p>• Initial Liquidity: 5 SOL</p>
                <p>• Initial Buy: {formData.initialBuySol || '0.1'} SOL</p>
                <p>• Total Cost: ~6 SOL</p>
              </div>
            </div>
            
            <Button 
              onClick={handleLaunch}
              disabled={isLoading}
              className="w-full bg-gradient-primary hover:opacity-90 shadow-glow"
              size="lg"
            >
              {isLoading ? (
                "Launching..."
              ) : (
                <>
                  <Rocket className="h-4 w-4 mr-2" />
                  Launch Token
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </DialogContent>
    </Dialog>
  );
};
