import React from 'react';
import { TokenCard } from './TokenCard';

const SAMPLE_TOKENS = [
  {
    name: "Moon Doge",
    symbol: "MDOGE",
    description: "The ultimate meme coin that's going to the moon! Join the pack and ride the wave to financial freedom. 🚀🐕",
    image: "https://images.pexels.com/photos/7728123/pexels-photo-7728123.jpeg?auto=compress&cs=tinysrgb&w=400",
    price: "$0.00123",
    marketCap: "$12.3K",
    holders: 234,
    timeAgo: "2h ago",
    isNew: true,
  },
  {
    name: "Pepe Rocket",
    symbol: "PEPR",
    description: "Rare Pepe meets rocket science. The most exclusive meme coin for true connoisseurs of internet culture.",
    image: "https://images.pexels.com/photos/8296280/pexels-photo-8296280.jpeg?auto=compress&cs=tinysrgb&w=400",
    price: "$0.00456",
    marketCap: "$45.6K",
    holders: 567,
    timeAgo: "5h ago",
  },
  {
    name: "Shiba Space",
    symbol: "SHIBSP",
    description: "Taking Shiba Inu to outer space! The first interplanetary meme coin with actual utility in the metaverse.",
    image: "https://images.pexels.com/photos/7788009/pexels-photo-7788009.jpeg?auto=compress&cs=tinysrgb&w=400",
    price: "$0.00789",
    marketCap: "$78.9K",
    holders: 891,
    timeAgo: "1d ago",
  },
  {
    name: "Cat Coin",
    symbol: "MEOW",
    description: "The purrfect cryptocurrency for cat lovers worldwide. Every transaction feeds a stray cat somewhere!",
    image: "https://images.pexels.com/photos/2061057/pexels-photo-2061057.jpeg?auto=compress&cs=tinysrgb&w=400",
    price: "$0.00234",
    marketCap: "$23.4K",
    holders: 345,
    timeAgo: "3h ago",
    isNew: true,
  },
  {
    name: "Banana Token",
    symbol: "BANANA",
    description: "Go bananas with this tropical meme coin! Sweet rewards await those who aren't afraid to go ape.",
    image: "https://images.pexels.com/photos/1327843/pexels-photo-1327843.jpeg?auto=compress&cs=tinysrgb&w=400",
    price: "$0.00567",
    marketCap: "$56.7K",
    holders: 678,
    timeAgo: "6h ago",
  },
  {
    name: "Diamond Hands",
    symbol: "DIAMOND",
    description: "For those with unbreakable diamond hands! The ultimate HODL token for true believers in crypto.",
    image: "https://images.pexels.com/photos/5475732/pexels-photo-5475732.jpeg?auto=compress&cs=tinysrgb&w=400",
    price: "$0.01234",
    marketCap: "$123K",
    holders: 1234,
    timeAgo: "12h ago",
  },
];

export const TokenGrid: React.FC = () => {
  return (
    <section className="py-16 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Trending 
            <span className="bg-gradient-primary bg-clip-text text-transparent"> Launches</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Discover the hottest meme coins launched by our community
          </p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {SAMPLE_TOKENS.map((token, index) => (
            <TokenCard key={index} token={token} />
          ))}
        </div>
      </div>
    </section>
  );
};
