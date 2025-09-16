import React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TrendingUp, Zap, Shield, Users } from 'lucide-react';

interface HeroSectionProps {
  onLaunchClick: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onLaunchClick }) => {
  return (
    <section className="relative py-20 bg-gradient-hero overflow-hidden">
      <div className="container mx-auto px-4 text-center relative z-10">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-5xl md:text-7xl font-bold mb-6">
            Launch Your
            <span className="bg-gradient-primary bg-clip-text text-transparent block">
              Meme Coin
            </span>
            in Minutes
          </h1>
          
          <p className="text-xl md:text-2xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            The easiest way to create, launch, and grow your meme coin on Solana. 
            Join thousands of successful launches!
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Button 
              size="lg"
              onClick={onLaunchClick}
              className="bg-gradient-primary hover:opacity-90 shadow-glow text-lg px-8 py-6"
            >
              <Zap className="h-5 w-5 mr-2" />
              Launch Now
            </Button>
            <Button 
              size="lg" 
              variant="outline"
              className="text-lg px-8 py-6 border-2"
            >
              View Launches
            </Button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16">
            <Card className="p-6 shadow-card hover:shadow-glow transition-all duration-300">
              <TrendingUp className="h-12 w-12 text-primary mb-4 mx-auto" />
              <h3 className="text-lg font-semibold mb-2">Trending Tokens</h3>
              <p className="text-muted-foreground">Discover the hottest meme coins before they moon</p>
            </Card>
            
            <Card className="p-6 shadow-card hover:shadow-glow transition-all duration-300">
              <Shield className="h-12 w-12 text-accent mb-4 mx-auto" />
              <h3 className="text-lg font-semibold mb-2">Secure & Fast</h3>
              <p className="text-muted-foreground">Built on Solana for lightning-fast transactions</p>
            </Card>
            
            <Card className="p-6 shadow-card hover:shadow-glow transition-all duration-300">
              <Users className="h-12 w-12 text-secondary mb-4 mx-auto" />
              <h3 className="text-lg font-semibold mb-2">Community Driven</h3>
              <p className="text-muted-foreground">Join a vibrant community of meme coin creators</p>
            </Card>
          </div>
        </div>
      </div>
      
      {/* Floating elements */}
      <div className="absolute top-20 left-10 w-20 h-20 bg-primary/20 rounded-full blur-xl animate-pulse"></div>
      <div className="absolute bottom-20 right-10 w-32 h-32 bg-accent/20 rounded-full blur-xl animate-pulse delay-1000"></div>
      <div className="absolute top-1/2 left-1/4 w-16 h-16 bg-secondary/20 rounded-full blur-xl animate-pulse delay-500"></div>
    </section>
  );
};
