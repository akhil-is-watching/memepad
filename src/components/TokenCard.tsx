import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, Users, Clock } from 'lucide-react';

interface TokenCardProps {
  token: {
    name: string;
    symbol: string;
    description: string;
    image: string;
    price: string;
    marketCap: string;
    holders: number;
    timeAgo: string;
    isNew?: boolean;
  };
}

export const TokenCard: React.FC<TokenCardProps> = ({ token }) => {
  return (
    <Card className="group hover:shadow-glow transition-all duration-300 cursor-pointer overflow-hidden">
      <div className="relative">
        <img 
          src={token.image} 
          alt={token.name}
          className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {token.isNew && (
          <Badge className="absolute top-2 right-2 bg-gradient-secondary">
            New
          </Badge>
        )}
      </div>
      
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="font-bold text-lg">{token.name}</h3>
            <p className="text-sm text-muted-foreground">${token.symbol}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold">{token.price}</p>
            <p className="text-xs text-muted-foreground">Price</p>
          </div>
        </div>
        
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
          {token.description}
        </p>
        
        <div className="flex items-center justify-between mb-4 text-xs text-muted-foreground">
          <div className="flex items-center">
            <TrendingUp className="h-3 w-3 mr-1" />
            MC: {token.marketCap}
          </div>
          <div className="flex items-center">
            <Users className="h-3 w-3 mr-1" />
            {token.holders} holders
          </div>
          <div className="flex items-center">
            <Clock className="h-3 w-3 mr-1" />
            {token.timeAgo}
          </div>
        </div>
        
        <Button className="w-full bg-gradient-primary hover:opacity-90">
          Buy Now
        </Button>
      </CardContent>
    </Card>
  );
};
