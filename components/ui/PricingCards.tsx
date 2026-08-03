'use client';

import React, { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

interface PricingCardProps {
  tier: 'listener' | 'producer' | 'studio';
  price: string;
  features: string[];
  recommended?: boolean;
}

export function PricingCards() {
  const [loading, setLoading] = useState<string | null>(null);

  const handleSubscribe = async (tier: string) => {
    setLoading(tier);
    
    try {
      // In production, call your API to create checkout session
      const response = await fetch('/api/stripe/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier }),
      });

      const { url } = await response.json();
      
      if (url) {
        window.location.href = url;
      }
    } catch (error) {
      console.error('Checkout error:', error);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto px-4">
      <PricingCard
        tier="listener"
        price="$9.99"
        features={[
          'Bit-perfect FLAC streaming',
          'Up to 24-bit/192kHz quality',
          'Real-time format indicators',
          'Gapless playback',
          'No downloads',
        ]}
      />
      
      <PricingCard
        tier="producer"
        price="$19.99"
        features={[
          'Everything in Listener',
          'WAV file downloads',
          'Access to stem files',
          'AI-generated metadata (BPM, Key)',
          'Watermarked downloads',
          'Priority support',
        ]}
        recommended={true}
        onSubscribe={() => handleSubscribe('producer')}
      />
      
      <PricingCard
        tier="studio"
        price="$49.99"
        features={[
          'Everything in Producer',
          'API access for integrations',
          'Unwatermarked downloads',
          'Commercial licensing',
          'Direct artist support',
          'Custom metadata requests',
        ]}
        onSubscribe={() => handleSubscribe('studio')}
      />
    </div>
  );
}

function PricingCard({ 
  tier, 
  price, 
  features, 
  recommended = false,
  onSubscribe 
}: PricingCardProps & { onSubscribe?: () => void }) {
  return (
    <div className={`relative bg-white rounded-2xl shadow-xl p-8 ${
      recommended ? 'ring-2 ring-green-500 scale-105' : ''
    }`}>
      {recommended && (
        <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-green-500 text-white px-4 py-1 rounded-full text-sm font-bold">
          Most Popular
        </span>
      )}
      
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold text-gray-600 uppercase tracking-wide">
          {tier.charAt(0).toUpperCase() + tier.slice(1)}
        </h3>
        <div className="mt-2">
          <span className="text-5xl font-bold text-gray-900">{price}</span>
          <span className="text-gray-500">/month</span>
        </div>
      </div>
      
      <ul className="space-y-3 mb-8">
        {features.map((feature, index) => (
          <li key={index} className="flex items-start">
            <svg className="w-5 h-5 text-green-500 mr-2 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <span className="text-gray-700">{feature}</span>
          </li>
        ))}
      </ul>
      
      {onSubscribe ? (
        <button
          onClick={onSubscribe}
          disabled={loading !== null}
          className={`w-full py-3 px-6 rounded-lg font-semibold transition-colors ${
            recommended
              ? 'bg-green-600 hover:bg-green-700 text-white'
              : 'bg-audiophile-900 hover:bg-audiophile-800 text-white'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {loading === tier ? 'Processing...' : `Choose ${tier}`}
        </button>
      ) : (
        <button
          disabled
          className="w-full py-3 px-6 rounded-lg font-semibold bg-gray-200 text-gray-500 cursor-not-allowed"
        >
          Current Plan
        </button>
      )}
    </div>
  );
}
