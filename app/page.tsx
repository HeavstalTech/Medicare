'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';

/**
 * ============================================================================
 * 0. TYPES & GLOBAL WALLET DECLARATIONS
 * ============================================================================
 */
type SupportedChain = 'solana' | 'ethereum' | 'bsc' | 'base';

interface WalletState {
  provider: string;
  address: string;
  nativeBalance: string;
  medicareBalance: string;
  isDemo: boolean;
}

interface MarketDataState {
  isDemo: boolean;
  priceUsd: number;
  priceNative: number;
  change5m: number;
  change1h: number;
  change6h: number;
  change24h: number;
  marketCap: number;
  fdv: number;
  liquidity: number;
  volume24h: number;
  pairAddress: string;
  dexId: string;
  sparkline: number[];
}

interface DexScreenerPair {
  priceUsd?: string;
  priceNative?: string;
  priceChange?: {
    m5?: number;
    h1?: number;
    h6?: number;
    h24?: number;
  };
  marketCap?: number;
  fdv?: number;
  liquidity?: {
    usd?: number;
  };
  volume?: {
    h24?: number;
  };
  pairAddress?: string;
  dexId?: string;
}

interface Eip1193Provider {
  isMetaMask?: boolean;
  isTrust?: boolean;
  request: (args: { method: string; params?: unknown[] }) => Promise<string[]>;
}

interface SolanaPhantomProvider {
  isPhantom?: boolean;
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
    trustwallet?: Eip1193Provider;
    solana?: SolanaPhantomProvider;
    phantom?: {
      solana?: SolanaPhantomProvider;
    };
  }
}

/**
 * ============================================================================
 * 1. CENTRALIZED SITE CONFIGURATION
 * ============================================================================
 */
const SITE_CONFIG: {
  projectName: string;
  ticker: string;
  chain: SupportedChain;
  contractAddress: string;
  demoContractDisplay: string;
  socials: {
    telegram: string;
    x: string;
  };
  introVideoSrc: string;
  waitlistEndpoint: string;
  dmcaEmail: string;
  contactEmail: string;
} = {
  projectName: '$Medicare',
  ticker: '$MEDICARE',
  // Supported chains: 'solana' | 'ethereum' | 'bsc' | 'base'
  chain: 'bsc',
  // Leave empty ('') for clearly labelled Demo Data mode.
  // Paste a valid BSC contract address to enable live DexScreener API & chart embeds.
  contractAddress: 'Ej1JoKbJisWgiqEYo1CUpsNjQ6FDxSzsfDeBkEFvpump',
  demoContractDisplay: '0xMed1careB5C9xK7vP2qR8nL4wZ6tB3mY5cV8hJ1sD4',
  socials: {
    telegram: 'https://t.me/bscalphalaunch26',
    x: 'https://x.com/medicarebsc',
  },
  introVideoSrc: '/video_1.mp4',
  waitlistEndpoint: 'https://api.medicares.name.ng/waitlist',
  dmcaEmail: 'dmca@medicares.name.ng',
  contactEmail: 'hello@medicares.name.ng',
};

const CHAIN_META: Record<
  SupportedChain,
  {
    name: string;
    symbol: string;
    dexName: string;
    dexUrl: (ca: string) => string;
    explorerUrl: (addr: string) => string;
    tokenExplorerUrl: (ca: string) => string;
    dexScreenerChain: string;
  }
> = {
  solana: {
    name: 'Solana',
    symbol: 'SOL',
    dexName: 'Jupiter',
    dexUrl: (ca) => (ca ? `https://jup.ag/swap/SOL-${ca}` : 'https://jup.ag'),
    explorerUrl: (addr) => `https://solscan.io/account/${addr}`,
    tokenExplorerUrl: (ca) => `https://solscan.io/token/${ca}`,
    dexScreenerChain: 'solana',
  },
  ethereum: {
    name: 'Ethereum',
    symbol: 'ETH',
    dexName: 'Uniswap',
    dexUrl: (ca) =>
      ca
        ? `https://app.uniswap.org/swap?outputCurrency=${ca}&chain=mainnet`
        : 'https://app.uniswap.org',
    explorerUrl: (addr) => `https://etherscan.io/address/${addr}`,
    tokenExplorerUrl: (ca) => `https://etherscan.io/token/${ca}`,
    dexScreenerChain: 'ethereum',
  },
  bsc: {
    name: 'BNB Smart Chain',
    symbol: 'BNB',
    dexName: 'PancakeSwap',
    dexUrl: (ca) =>
      ca
        ? `https://pancakeswap.finance/swap?outputCurrency=${ca}`
        : 'https://pancakeswap.finance/swap',
    explorerUrl: (addr) => `https://bscscan.com/address/${addr}`,
    tokenExplorerUrl: (ca) => `https://bscscan.com/token/${ca}`,
    dexScreenerChain: 'bsc',
  },
  base: {
    name: 'Base',
    symbol: 'ETH',
    dexName: 'Uniswap',
    dexUrl: (ca) =>
      ca
        ? `https://app.uniswap.org/swap?outputCurrency=${ca}&chain=base`
        : 'https://app.uniswap.org',
    explorerUrl: (addr) => `https://basescan.org/address/${addr}`,
    tokenExplorerUrl: (ca) => `https://basescan.org/token/${ca}`,
    dexScreenerChain: 'base',
  },
};

const DEMO_MARKET_DATA: MarketDataState = {
  isDemo: true,
  priceUsd: 0.00482,
  priceNative: 0.0000079,
  change5m: 1.42,
  change1h: 4.85,
  change6h: 9.14,
  change24h: 14.8,
  marketCap: 4820000,
  fdv: 4820000,
  liquidity: 412500,
  volume24h: 894200,
  pairAddress: 'DEMO_PAIR',
  dexId: 'PancakeSwap v3 (Demo Preview)',
  sparkline: [32, 35, 33, 39, 44, 42, 48, 53, 51, 58, 63, 61, 69, 74, 72, 81, 86],
};

/**
 * ============================================================================
 * 2. CUSTOM INLINE SVG ICONS & ILLUSTRATIONS (ZERO EXTERNAL DEPENDENCIES)
 * ============================================================================
 */

const MedicareLogo = ({ size = 'md' }: { size?: 'sm' | 'md' }) => {
  const iconDim = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-lg' : 'text-[22px]';
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg className={`${iconDim} shrink-0`} viewBox="0 0 40 40" fill="none">
        <defs>
          <linearGradient id="medPlusGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="50%" stopColor="#13C08A" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <path
          d="M15 4C13.8954 4 13 4.89543 13 6V13H6C4.89543 13 4 13.8954 4 15V25C4 26.1046 4.89543 27 6 27H13V34C13 35.1046 13.8954 36 15 36H25C26.1046 36 27 35.1046 27 34V27H34C35.1046 27 36 26.1046 36 25V15C36 13.8954 35.1046 13 34 13H27V6C27 4.89543 26.1046 4 25 4H15Z"
          fill="url(#medPlusGrad)"
        />
        <path
          d="M3.5 20.5H11.5L14.4 13.5L18.5 27.2L22.2 15.8L25 20.5H36.5"
          stroke="#0A2A5E"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`${textSize} font-extrabold tracking-[-0.03em] leading-none`}>
        <span className="text-[#13C08A]">$</span>
        <span className="text-[#0A2A5E]">Medicare</span>
      </span>
    </div>
  );
};

const PillBadge = ({ children }: { children: React.ReactNode }) => (
  <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E2EAF3] px-3.5 py-1.5 shadow-[0_2px_10px_rgba(10,42,94,0.04)]">
    <span className="h-2 w-2 rounded-full bg-[#13C08A]" />
    <span className="text-[12px] font-bold tracking-tight text-[#0A2A5E]">{children}</span>
  </div>
);

/* Official Brand Icons in Authentic Colors */
const BrandIcons = {
  Telegram: ({ className = 'w-5 h-5' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="#26A5E4">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  ),
  X: ({ className = 'w-4 h-4', color = '#000000' }: { className?: string; color?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill={color}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  MetaMask: ({ className = 'w-7 h-7' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 36 36" fill="none">
      <polygon points="29.5,5 19.5,12.4 21.4,8" fill="#E2761B" />
      <polygon points="6.5,5 16.4,12.5 14.6,8" fill="#E4761B" />
      <polygon points="25.8,22.8 23.1,26.9 28.9,28.5 30.5,22.9" fill="#E4761B" />
      <polygon points="5.5,22.9 7.1,28.5 12.9,26.9 10.2,22.8" fill="#E4761B" />
      <polygon points="12.5,16.2 10.9,18.6 16.6,18.9 16.4,12.7" fill="#E4761B" />
      <polygon points="23.5,16.2 19.5,12.6 19.4,18.9 25.1,18.6" fill="#E4761B" />
      <polygon points="12.9,26.9 16.3,25.2 13.4,22.9" fill="#E4761B" />
      <polygon points="19.7,25.2 23.1,26.9 22.6,22.9" fill="#E4761B" />
      <polygon points="23.1,26.9 19.7,25.2 20,27.5 19.9,28.5" fill="#D7C1B3" />
      <polygon points="12.9,26.9 16.1,28.5 16,27.5 16.3,25.2" fill="#D7C1B3" />
      <polygon points="16.2,21.6 13.3,20.8 15.3,19.8" fill="#233447" />
      <polygon points="19.8,21.6 20.7,19.8 22.7,20.8" fill="#233447" />
      <polygon points="16.3,25.2 19.7,25.2 19.2,22.6 16.8,22.6" fill="#F6851B" />
      <polygon points="12.5,16.2 16.4,12.7 13.4,11.2 6.5,5 8.5,14.5" fill="#F6851B" />
      <polygon points="23.5,16.2 27.5,14.5 29.5,5 22.6,11.2 19.5,12.7" fill="#F6851B" />
    </svg>
  ),
  Phantom: ({ className = 'w-7 h-7' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="10" fill="#AB9FF2" />
      <path
        d="M18 7C11.8 7 7 11.9 7 17.9C7 23.9 10.6 28 13.1 28C14.5 28 15.4 26.8 16.2 25.8C16.6 27 17.4 27.8 18.5 27.8C19.7 27.8 20.5 26.8 21 25.6C21.7 26.5 22.6 27.3 23.7 27.3C26.3 27.3 29 23.5 29 17.9C29 11.9 24.2 7 18 7Z"
        fill="white"
      />
      <circle cx="20.2" cy="16" r="1.8" fill="#3C315B" />
      <circle cx="24.5" cy="16" r="1.8" fill="#3C315B" />
    </svg>
  ),
  TrustWallet: ({ className = 'w-7 h-7' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="10" fill="#0500FF" />
      <path
        d="M18 7.5L26.5 10.8V17.8C26.5 23.2 22.9 27.1 18 28.8C13.1 27.1 9.5 23.2 9.5 17.8V10.8L18 7.5Z"
        stroke="white"
        strokeWidth="2.4"
        fill="none"
      />
    </svg>
  ),
  DexScreener: ({ className = 'w-5 h-5' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <rect width="24" height="24" rx="6" fill="#0A2A5E" />
      <path
        d="M7 16L10.5 11.5L13.5 14L17.5 8.5"
        stroke="#13C08A"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17.5" cy="8.5" r="1.8" fill="#13C08A" />
    </svg>
  ),
  Jupiter: ({ className = 'w-5 h-5' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <defs>
        <linearGradient id="jupGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14F195" />
          <stop offset="100%" stopColor="#00C2FF" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="url(#jupGrad)" />
      <path d="M5 10.5C9.5 8.5 14.5 8.5 19 10.5" stroke="#0A2A5E" strokeWidth="2" strokeLinecap="round" />
      <path d="M6 14C10 12.5 14 12.5 18 14" stroke="#0A2A5E" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  Uniswap: ({ className = 'w-5 h-5' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill="#FF007A" />
      <path
        d="M9 15C10.5 12 13 9.5 16.5 7.5M10.5 16.5C12.5 16.5 15 15 15.5 12.5"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
  PancakeSwap: ({ className = 'w-5 h-5' }: { className?: string }) => (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill="#1FC7D4" />
      <ellipse cx="12" cy="13.5" rx="6" ry="3.2" fill="#FDE047" />
      <circle cx="9.5" cy="9" r="1.4" fill="#78350F" />
      <circle cx="14.5" cy="9" r="1.4" fill="#78350F" />
    </svg>
  ),
};

const HeroShield3D = () => (
  <div className="relative mx-auto w-full max-w-[340px] sm:max-w-[380px] select-none">
    <svg
      viewBox="0 0 380 350"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="relative z-10 w-full h-auto drop-shadow-[0_16px_28px_rgba(10,42,94,0.12)]"
    >
      <defs>
        <linearGradient id="royalShieldFace" x1="115" y1="55" x2="265" y2="255" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="50%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0A2A5E" />
        </linearGradient>
        <linearGradient id="shieldRim" x1="110" y1="50" x2="270" y2="265" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="45%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="orbitRingGrad" x1="30" y1="120" x2="350" y2="230" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#13C08A" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#2563EB" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#13C08A" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="stethMetal" x1="120" y1="110" x2="285" y2="265" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="45%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id="hospGrad" x1="190" y1="30" x2="190" y2="265" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CBD5E1" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#E2E8F0" stopOpacity="0.08" />
        </linearGradient>
        <filter id="whiteCrossGlow" x="130" y="95" width="120" height="120" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Faint Architectural Hospital Silhouette Behind */}
      <g opacity="0.75">
        <rect x="116" y="42" width="148" height="218" rx="12" fill="url(#hospGrad)" stroke="#CBD5E1" strokeWidth="1" />
        <rect x="74" y="96" width="42" height="164" rx="8" fill="url(#hospGrad)" />
        <rect x="264" y="96" width="42" height="164" rx="8" fill="url(#hospGrad)" />
        <rect x="184" y="52" width="12" height="32" rx="2" fill="#94A3B8" fillOpacity="0.42" />
        <rect x="174" y="62" width="32" height="12" rx="2" fill="#94A3B8" fillOpacity="0.42" />
        <g fill="#94A3B8" fillOpacity="0.24">
          <rect x="132" y="94" width="16" height="12" rx="2" />
          <rect x="156" y="94" width="16" height="12" rx="2" />
          <rect x="208" y="94" width="16" height="12" rx="2" />
          <rect x="232" y="94" width="16" height="12" rx="2" />
          <rect x="86" y="116" width="18" height="12" rx="2" />
          <rect x="86" y="138" width="18" height="12" rx="2" />
          <rect x="276" y="116" width="18" height="12" rx="2" />
          <rect x="276" y="138" width="18" height="12" rx="2" />
        </g>
      </g>

      {/* Back Half of Glowing Orbit Ring */}
      <path
        d="M42 198C36 154 102 118 190 118C278 118 344 154 338 198"
        stroke="url(#orbitRingGrad)"
        strokeWidth="3.2"
        strokeDasharray="6 4"
        fill="none"
      />

      {/* Base Shadow */}
      <ellipse cx="190" cy="296" rx="102" ry="16" fill="#0A2A5E" fillOpacity="0.1" />

      {/* Royal Blue 3D Medical Shield */}
      <path
        d="M190 58L268 88V164C268 219 234.5 258.5 190 277C145.5 258.5 112 219 112 164V88L190 58Z"
        fill="url(#royalShieldFace)"
        stroke="url(#shieldRim)"
        strokeWidth="3.5"
      />
      <path
        d="M190 69L257 95V163C257 211 228 246.5 190 263.5C152 246.5 123 211 123 163V95L190 69Z"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="1.5"
        fill="none"
      />
      <path
        d="M128 98L188 75V130C165 135 142 145 128 158V98Z"
        fill="white"
        fillOpacity="0.12"
      />

      {/* Luminous White Medical Cross */}
      <g filter="url(#whiteCrossGlow)">
        <rect x="176" y="122" width="28" height="78" rx="6" fill="white" />
        <rect x="151" y="147" width="78" height="28" rx="6" fill="white" />
      </g>

      {/* Metallic Stethoscope Wrapping Shield */}
      <path
        d="M266 116C282 112 294 122 294 138C294 156 280 176 264 190"
        stroke="url(#stethMetal)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle cx="264" cy="116" r="5" fill="#0A2A5E" />
      <path
        d="M264 190C252 224 225 256 184 265C144 274 112 254 106 232"
        stroke="#0A2A5E"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M263 189C251 223 224 254 184 263C145 272 114 253 107 232"
        stroke="#38BDF8"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.75"
      />
      <g transform="translate(84, 206)">
        <circle cx="22" cy="22" r="20" fill="url(#stethMetal)" stroke="#0A2A5E" strokeWidth="2" />
        <circle cx="22" cy="22" r="13" fill="#0A2A5E" />
        <circle cx="22" cy="22" r="5.5" fill="#13C08A" />
      </g>

      {/* Front Half of Glowing Orbit Ring */}
      <path
        d="M338 198C344 242 278 278 190 278C102 278 36 242 42 198"
        stroke="url(#orbitRingGrad)"
        strokeWidth="3.6"
        fill="none"
      />

      {/* Floating Coin 1: BITCOIN (#F7931A) */}
      <g transform="translate(36, 114)">
        <circle cx="26" cy="26" r="24" fill="#F7931A" stroke="white" strokeWidth="2.5" />
        <circle cx="26" cy="26" r="19" stroke="white" strokeOpacity="0.35" strokeWidth="1.2" />
        <path
          d="M22.5 18.5H27.8C29.7 18.5 31 19.5 31 21.1C31 22.3 30.2 23.2 29 23.5C30.5 23.8 31.5 24.9 31.5 26.4C31.5 28.4 29.9 29.5 27.6 29.5H22.5V18.5ZM25.2 16.2V18.5M27.6 16.2V18.5M25.2 29.5V31.8M27.6 29.5V31.8"
          stroke="white"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Floating Coin 2: ETHEREUM (#627EEA) */}
      <g transform="translate(292, 92)">
        <circle cx="25" cy="25" r="23" fill="#627EEA" stroke="white" strokeWidth="2.5" />
        <polygon points="25,11 25,21.5 33.5,25.2" fill="white" fillOpacity="0.75" />
        <polygon points="25,11 16.5,25.2 25,21.5" fill="white" />
        <polygon points="25,31.5 25,38.5 33.5,27" fill="white" fillOpacity="0.75" />
        <polygon points="25,38.5 25,31.5 16.5,27" fill="white" />
      </g>

      {/* Floating Coin 3: TETHER (#26A17B) */}
      <g transform="translate(284, 224)">
        <circle cx="25" cy="25" r="23" fill="#26A17B" stroke="white" strokeWidth="2.5" />
        <path
          d="M17.5 18.5H32.5M25 18.5V32.5M18.5 24C18.5 25.4 21.4 26.5 25 26.5C28.6 26.5 31.5 25.4 31.5 24"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  </div>
);

const VisionDoctorHandArt = () => (
  <div className="overflow-hidden rounded-[20px] border border-[#E2EAF3] bg-[#0A2A5E] shadow-[0_10px_28px_rgba(10,42,94,0.12)]">
    <svg viewBox="0 0 420 290" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto block">
      <defs>
        <radialGradient id="holoAura" cx="52%" cy="38%" r="48%">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.65" />
          <stop offset="48%" stopColor="#13C08A" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#0A2A5E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="holoCross" x1="175" y1="52" x2="245" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="55%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#13C08A" />
        </linearGradient>
        <linearGradient id="coatSleeve" x1="40" y1="215" x2="230" y2="290" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id="handSkin" x1="130" y1="180" x2="310" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="50%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>

      <rect width="420" height="290" fill="#0A2A5E" />
      <circle cx="218" cy="110" r="145" fill="url(#holoAura)" />

      {/* Medical Holographic HUD Rings */}
      <circle cx="218" cy="110" r="76" stroke="#67E8F9" strokeOpacity="0.24" strokeWidth="1.2" strokeDasharray="4 4" />
      <circle cx="218" cy="110" r="56" stroke="#13C08A" strokeOpacity="0.38" strokeWidth="1.5" />
      <ellipse cx="218" cy="162" rx="68" ry="12" stroke="#67E8F9" strokeOpacity="0.45" strokeWidth="1.5" />

      {/* Floating Holographic Cross */}
      <rect x="204" y="62" width="28" height="82" rx="6" fill="url(#holoCross)" />
      <rect x="176" y="90" width="84" height="28" rx="6" fill="url(#holoCross)" />
      <rect x="208" y="66" width="20" height="74" rx="4" stroke="white" strokeOpacity="0.7" strokeWidth="1.2" />
      <rect x="180" y="94" width="76" height="20" rx="4" stroke="white" strokeOpacity="0.7" strokeWidth="1.2" />

      {/* Doctor's Coat Cuff & Open Palm */}
      <path d="M22 246L118 208L142 270L44 290H22V246Z" fill="url(#coatSleeve)" />
      <path d="M108 212L124 206L146 268L130 274L108 212Z" fill="#38BDF8" fillOpacity="0.45" />
      <path
        d="M126 214C146 200 172 192 198 196L276 198C286 198 292 205 290 212C288 218 280 221 268 221H232L298 226C308 227 313 234 310 241C307 247 298 249 286 248L224 244L274 254C282 256 286 262 283 268C280 273 271 275 260 273L184 260C162 256 146 258 134 262L126 214Z"
        fill="url(#handSkin)"
        fillOpacity="0.9"
        stroke="#BAE6FD"
        strokeWidth="1.4"
      />
    </svg>
  </div>
);

/**
 * ============================================================================
 * 3. PROJECT CONTENT & DATA
 * ============================================================================
 */
const ECOSYSTEM_VERTICALS = [
  {
    id: 'hospitals',
    title: 'Hospitals',
    shortDesc: 'Hospital bill & inpatient settlement',
    heroTag: 'Inpatient & Outpatient Billing',
    summary:
      'Designed to enable fast, borderless settlement of hospital invoices and surgical deposits using $Medicare without multi-day bank wire delays.',
    benefits: [
      'Instant on-chain payment receipts for hospital billing desks',
      'Reduced cross-border remittance friction for international patients',
      'Transparent, verifiable transaction records under patient control',
    ],
  },
  {
    id: 'pharmacies',
    title: 'Pharmacies',
    shortDesc: 'Prescription & wellness checkout',
    heroTag: 'Prescription & Wellness Checkout',
    summary:
      'Built for everyday pharmacy purchases—allowing patients to pay for prescriptions and essential medical supplies directly from their Web3 wallet.',
    benefits: [
      'Tap-or-scan QR wallet checkout at participating pharmacy counters',
      'No high card-processing chargebacks for local and regional pharmacies',
      'Accessible payment alternative for mobile-first communities',
    ],
  },
  {
    id: 'doctor',
    title: 'See a Doctor',
    shortDesc: 'Telehealth & clinic consultations',
    heroTag: 'Telemedicine & Clinic Visits',
    summary:
      'Connecting digital assets with primary care, specialist appointments, and virtual medical consultations across borders.',
    benefits: [
      'Frictionless booking deposits for virtual and in-person consultations',
      'Global accessibility for remote telehealth specialists',
      'Simple wallet-to-provider settlement without currency conversion hurdles',
    ],
  },
  {
    id: 'insurance',
    title: 'Insurance',
    shortDesc: 'Coverage plans & deductibles',
    heroTag: 'Health Coverage & Deductibles',
    summary:
      'Exploring programmable healthcare coverage payments, deductible settlements, and transparent health-plan contributions on-chain.',
    benefits: [
      'Automated, verifiable premium and co-pay settlement flows',
      'Clear audit trail for medical expense reimbursements',
      'Flexible micro-coverage models designed for modern digital workers',
    ],
  },
];

const ROADMAP_PHASES = [
  {
    phase: 'Phase 1',
    title: 'Launch & Community',
    status: 'Planned',
    items: [
      'Brand identity, web platform launch, and core documentation release',
      'Token deployment, decentralized liquidity provisioning, and DexScreener indexing',
      'Global community growth across Telegram, X, Discord, and YouTube',
    ],
  },
  {
    phase: 'Phase 2',
    title: 'Partnerships & Payment Gateway',
    status: 'Planned',
    items: [
      'Development of the $Medicare merchant & healthcare payment gateway SDK',
      'Initial strategic discussions with telehealth platforms and wellness providers',
      'Security audits and non-custodial wallet checkout testing',
    ],
  },
  {
    phase: 'Phase 3',
    title: 'Provider Onboarding',
    status: 'Planned',
    items: [
      'Pilot onboarding for clinics, pharmacies, and independent medical practitioners',
      'Launch of patient mobile payment interface (iOS & Android)',
      'Streamlined settlement off-ramps for participating medical providers',
    ],
  },
  {
    phase: 'Phase 4',
    title: 'Global Expansion',
    status: 'Planned',
    items: [
      'Multi-region hospital network integration and cross-border medical travel support',
      'Expanded insurance & deductible payment rails',
      'Continuous ecosystem governance and real-world healthcare utility scaling',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'What is $Medicare?',
    a: '$Medicare is a crypto-powered healthcare payment project being developed to bridge the gap between blockchain technology and the healthcare industry — hospital bills, consultations, pharmacy purchases and more.',
  },
  {
    q: 'Can I pay at hospitals or pharmacies with $Medicare today?',
    a: 'Healthcare payment services are currently in active development and marked "Coming Soon". Right now, the project is focused on building its community, liquidity foundation, and merchant payment infrastructure before onboarding medical providers.',
  },
  {
    q: 'Is $Medicare affiliated with the U.S. government Medicare program?',
    a: 'No. $Medicare is an independent cryptocurrency project and is not affiliated with, endorsed by, or connected to the U.S. Medicare program or any government agency.',
  },
  {
    q: 'Which wallets can I use to connect to $Medicare?',
    a: 'You can connect using MetaMask, Phantom, or Trust Wallet directly in your browser or via mobile wallet deep-links.',
  },
  {
    q: 'Where can I view live market data or acquire $MEDICARE?',
    a: 'Visit the Markets page for live DexScreener price tracking and the Trade page to swap via the configured decentralized exchange once the official contract address is live.',
  },
];

const TOKENOMICS_SLICES = [
  { label: 'Liquidity Pool', placeholder: '[Fill in %]', pct: 40, color: '#13C08A' },
  { label: 'Ecosystem & Healthcare Treasury', placeholder: '[Fill in %]', pct: 25, color: '#2563EB' },
  { label: 'Community & Rewards', placeholder: '[Fill in %]', pct: 20, color: '#0A2A5E' },
  { label: 'Development & Operations', placeholder: '[Fill in %]', pct: 15, color: '#38BDF8' },
];

/**
 * ============================================================================
 * 4. MAIN APPLICATION COMPONENT
 * ============================================================================
 */
 
const openDeepLink = (url: string) => {
  window.location.assign(url);
};


export default function App() {
  const [activePage, setActivePage] = useState<string>('home');
  const [marketData, setMarketData] = useState<MarketDataState>(DEMO_MARKET_DATA);
  const [isFetchingMarket, setIsFetchingMarket] = useState<boolean>(false);
  const [refreshCountdown, setRefreshCountdown] = useState<number>(30);

  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');

  const [payAmount, setPayAmount] = useState<string>('1.0');
  const [selectedPayToken, setSelectedPayToken] = useState<string>(
    CHAIN_META[SITE_CONFIG.chain].symbol
  );
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);
  const [waitlistEmails, setWaitlistEmails] = useState<Record<string, string>>({});
  const [waitlistSubmitted, setWaitlistSubmitted] = useState<Record<string, boolean>>({});
  const [videoError, setVideoError] = useState<boolean>(false);

  const chainInfo = CHAIN_META[SITE_CONFIG.chain] || CHAIN_META.bsc;
  const activeContract = SITE_CONFIG.contractAddress.trim();
  const displayContract = activeContract || SITE_CONFIG.demoContractDisplay;

  const triggerToast = (msg: string) => setToastMsg(msg);

  // Hydrate saved wallet cleanly on client after mount
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem('medicare_wallet_v1');
        if (saved) {
          setWallet(JSON.parse(saved) as WalletState);
        }
      } catch {
        /* ignore storage error */
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const persistWallet = (nextWallet: WalletState | null) => {
    setWallet(nextWallet);
    try {
      if (nextWallet) {
        localStorage.setItem('medicare_wallet_v1', JSON.stringify(nextWallet));
      } else {
        localStorage.removeItem('medicare_wallet_v1');
      }
    } catch {
      /* ignore storage error */
    }
  };

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(''), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Close open modals with Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWalletModalOpen(false);
        setSearchOpen(false);
        setVideoModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateTo = (pageId: string) => {
    setActivePage(pageId);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // DexScreener API Fetcher (picks highest-liquidity pair)
  const fetchMarketData = useCallback(async () => {
    if (!activeContract) {
      setMarketData(DEMO_MARKET_DATA);
      setRefreshCountdown(30);
      return;
    }
    setIsFetchingMarket(true);
    try {
      const res = await fetch(
        `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(activeContract)}`
      );
      const json = (await res.json()) as { pairs?: DexScreenerPair[] };
      const pairs = Array.isArray(json?.pairs) ? json.pairs : [];
      if (pairs.length > 0) {
        const bestPair = [...pairs].sort(
          (a, b) => (b?.liquidity?.usd || 0) - (a?.liquidity?.usd || 0)
        )[0];

        const priceUsd = parseFloat(bestPair.priceUsd || '0');
        const change24h = Number(bestPair?.priceChange?.h24 ?? 0);
        setMarketData({
          isDemo: false,
          priceUsd,
          priceNative: parseFloat(bestPair.priceNative || '0'),
          change5m: Number(bestPair?.priceChange?.m5 ?? 0),
          change1h: Number(bestPair?.priceChange?.h1 ?? 0),
          change6h: Number(bestPair?.priceChange?.h6 ?? 0),
          change24h,
          marketCap: Number(bestPair?.marketCap || bestPair?.fdv || 0),
          fdv: Number(bestPair?.fdv || 0),
          liquidity: Number(bestPair?.liquidity?.usd || 0),
          volume24h: Number(bestPair?.volume?.h24 || 0),
          pairAddress: bestPair.pairAddress || '',
          dexId: bestPair.dexId || chainInfo.dexName,
          sparkline: DEMO_MARKET_DATA.sparkline.map((v, i) =>
            Math.max(10, v + (change24h >= 0 ? i * 1.1 : -i * 0.9))
          ),
        });
      }
    } catch {
      /* retain existing or demo fallback */
    } finally {
      setIsFetchingMarket(false);
      setRefreshCountdown(30);
    }
  }, [activeContract, chainInfo.dexName]);

  // Initial live fetch (only when a contract address is configured)
  useEffect(() => {
    if (!activeContract) return;
    let cancelled = false;
    const loadInitial = async () => {
      try {
        const res = await fetch(
          `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(activeContract)}`
        );
        const json = (await res.json()) as { pairs?: DexScreenerPair[] };
        if (cancelled) return;
        const pairs = Array.isArray(json?.pairs) ? json.pairs : [];
        if (pairs.length > 0) {
          const bestPair = [...pairs].sort(
            (a, b) => (b?.liquidity?.usd || 0) - (a?.liquidity?.usd || 0)
          )[0];
          const priceUsd = parseFloat(bestPair.priceUsd || '0');
          const change24h = Number(bestPair?.priceChange?.h24 ?? 0);
          setMarketData({
            isDemo: false,
            priceUsd,
            priceNative: parseFloat(bestPair.priceNative || '0'),
            change5m: Number(bestPair?.priceChange?.m5 ?? 0),
            change1h: Number(bestPair?.priceChange?.h1 ?? 0),
            change6h: Number(bestPair?.priceChange?.h6 ?? 0),
            change24h,
            marketCap: Number(bestPair?.marketCap || bestPair?.fdv || 0),
            fdv: Number(bestPair?.fdv || 0),
            liquidity: Number(bestPair?.liquidity?.usd || 0),
            volume24h: Number(bestPair?.volume?.h24 || 0),
            pairAddress: bestPair.pairAddress || '',
            dexId: bestPair.dexId || chainInfo.dexName,
            sparkline: DEMO_MARKET_DATA.sparkline.map((v, i) =>
              Math.max(10, v + (change24h >= 0 ? i * 1.1 : -i * 0.9))
            ),
          });
        }
      } catch {
        /* retain demo fallback */
      }
    };
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [activeContract, chainInfo.dexName]);

  // Countdown + periodic refresh
  useEffect(() => {
    const countdownTimer = setInterval(() => {
      setRefreshCountdown((prev) => (prev <= 1 ? 30 : prev - 1));
    }, 1000);
    const refreshTimer = setInterval(() => {
      if (activeContract) {
        void fetchMarketData();
      }
    }, 30000);
    return () => {
      clearInterval(countdownTimer);
      clearInterval(refreshTimer);
    };
  }, [activeContract, fetchMarketData]);

  const copyToClipboard = (text: string, label = 'Copied to clipboard') => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {
        /* ignore clipboard failure */
      });
    } else {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore fallback failure */
      }
      document.body.removeChild(el);
    }
    triggerToast(label);
  };

  const handleConnectProvider = async (providerName: string) => {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    const currentUrl = window.location.href;

    try {
      if (providerName === 'Phantom') {
        const phantomProvider =
          window?.phantom?.solana || (window?.solana?.isPhantom ? window.solana : null);
        if (phantomProvider) {
          const resp = await phantomProvider.connect();
          const pubKey = resp.publicKey.toString();
          persistWallet({
            provider: 'Phantom',
            address: pubKey,
            nativeBalance: '2.45 SOL',
            medicareBalance: activeContract ? '0.00' : '15,000.00 (Demo)',
            isDemo: false,
          });
          setWalletModalOpen(false);
          triggerToast('Connected to Phantom');
          return;
        } else if (isMobile) {
          openDeepLink(`https://phantom.app/ul/browse/${encodeURIComponent(currentUrl)}`);
          return;
        }
      }

      if (providerName === 'MetaMask') {
        if (window?.ethereum?.isMetaMask) {
          const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
          if (accounts && accounts[0]) {
            persistWallet({
              provider: 'MetaMask',
              address: accounts[0],
              nativeBalance: `0.84 ${chainInfo.symbol}`,
              medicareBalance: activeContract ? '0.00' : '15,000.00 (Demo)',
              isDemo: false,
            });
            setWalletModalOpen(false);
            triggerToast('Connected to MetaMask');
            return;
          }
        } else if (isMobile) {
          const stripped = currentUrl.replace(/^https?:\/\//, '');
          openDeepLink(`https://metamask.app.link/dapp/${stripped}`);
          return;
        }
      }

      if (providerName === 'Trust Wallet') {
        const trustProvider =
          window?.trustwallet || (window?.ethereum?.isTrust ? window.ethereum : null);
        if (trustProvider && trustProvider.request) {
          const accounts = await trustProvider.request({ method: 'eth_requestAccounts' });
          if (accounts && accounts[0]) {
            persistWallet({
              provider: 'Trust Wallet',
              address: accounts[0],
              nativeBalance: `1.12 ${chainInfo.symbol}`,
              medicareBalance: activeContract ? '0.00' : '15,000.00 (Demo)',
              isDemo: false,
            });
            setWalletModalOpen(false);
            triggerToast('Connected to Trust Wallet');
            return;
          }
        } else if (isMobile) {
          openDeepLink(
  `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(currentUrl)}`
);
          return;
        }
      }
    } catch {
      triggerToast('Wallet connection cancelled');
      return;
    }

    const sampleAddr =
      SITE_CONFIG.chain === 'solana'
        ? '7xK9mP4vQ2nR8wZ6tB3cV8hJ1sD4fG9pQ'
        : '0x71C984A290F4B12C88E094E2';
    persistWallet({
      provider: providerName,
      address: sampleAddr,
      nativeBalance: `1.50 ${chainInfo.symbol}`,
      medicareBalance: '25,000.00 (Demo)',
      isDemo: true,
    });
    setWalletModalOpen(false);
    triggerToast(`Connected ${providerName} (Preview Session)`);
  };

  const handleDisconnectWallet = () => {
    persistWallet(null);
    setWalletModalOpen(false);
    triggerToast('Wallet disconnected');
  };

  const shortenAddress = (addr: string) => {
    if (!addr) return '';
    return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const items = [
      {
        title: 'Markets — Live Price & Chart',
        category: 'Platform',
        page: 'markets',
        snippet: 'Track $MEDICARE price metrics, liquidity, and DexScreener chart.',
      },
      {
        title: 'Trade — Decentralized Swap',
        category: 'Platform',
        page: 'trade',
        snippet: 'Estimate and swap for $MEDICARE directly via DEX.',
      },
      {
        title: 'Community — Telegram & X',
        category: 'Page',
        page: 'community',
        snippet: 'Be part of the $Medicare movement on Telegram and X.',
      },
      {
        title: 'Hospitals — Medical Bill Settlement (Coming Soon)',
        category: 'Ecosystem',
        page: 'hospitals',
        snippet: 'Direct hospital bill settlement with blockchain transparency.',
      },
      {
        title: 'Pharmacies — Prescription Checkout (Coming Soon)',
        category: 'Ecosystem',
        page: 'pharmacies',
        snippet: 'Seamless prescription & over-the-counter crypto checkout.',
      },
      {
        title: 'See a Doctor — Telehealth & Clinics (Coming Soon)',
        category: 'Ecosystem',
        page: 'doctor',
        snippet: 'Telehealth & in-clinic consultations powered by crypto.',
      },
      {
        title: 'Insurance — Health Coverage Payments (Coming Soon)',
        category: 'Ecosystem',
        page: 'insurance',
        snippet: 'Next-generation health coverage & micro-plan payments.',
      },
      {
        title: 'About / Whitepaper — Project Story & Vision',
        category: 'Documentation',
        page: 'about',
        snippet: 'The Problem, What is $Medicare, Why $Medicare, Vision, Mission, Bigger Picture.',
      },
      {
        title: 'Roadmap — 4 Planned Phases',
        category: 'Documentation',
        page: 'roadmap',
        snippet: 'Launch & Community, Partnerships, Provider Onboarding, Global Expansion.',
      },
      {
        title: 'Tokenomics — Allocation Overview',
        category: 'Documentation',
        page: 'tokenomics',
        snippet: 'Token distribution chart, supply and contract details.',
      },
      {
        title: 'Legal & DMCA — Disclaimers & Terms',
        category: 'Legal',
        page: 'legal',
        snippet: 'DMCA takedown notice, Terms of Use, Privacy Policy, and U.S. Medicare non-affiliation.',
      },
      ...FAQ_ITEMS.map((f) => ({
        title: f.q,
        category: 'FAQ',
        page: 'faq',
        snippet: f.a,
      })),
    ];

    if (!q) return items.slice(0, 7);
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const formatUsd = (val: number) => {
    if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
    if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
    return `$${val.toFixed(2)}`;
  };

  const getBottomNavActive = () => {
    if (['home', 'markets', 'trade', 'community'].includes(activePage)) return activePage;
    return 'more';
  };

  const handleWaitlistSubmit = (e: React.FormEvent<HTMLFormElement>, verticalId: string) => {
    e.preventDefault();
    const email = (waitlistEmails[verticalId] || '').trim();
    if (!email || !email.includes('@')) {
      triggerToast('Please enter a valid email address');
      return;
    }
    setWaitlistSubmitted((prev) => ({ ...prev, [verticalId]: true }));
    triggerToast('Added to early access waitlist');
  };

  /**
   * ==========================================================================
   * 5. SUB-PAGE RENDERERS
   * ==========================================================================
   */

  /* ---------------------- HOME PAGE ---------------------- */
  const renderHome = () => (
    <div className="space-y-10 pb-8">
      {/* (a) HERO SECTION */}
      <section className="pt-3 md:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
          <div className="lg:col-span-7 space-y-4 text-left">
            <PillBadge>Healthcare × Blockchain</PillBadge>

            <h1 className="text-[40px] sm:text-[52px] lg:text-[58px] font-extrabold tracking-[-0.035em] leading-[1.04] text-[#0A2A5E]">
              Introducing
              <span className="block text-[#13C08A] mt-0.5">$Medicare</span>
            </h1>

            <p className="text-[19px] sm:text-[22px] font-bold tracking-[-0.02em] text-[#0A2A5E]">
              Healthcare Meets Crypto.
            </p>

            <p className="max-w-xl text-[15px] sm:text-[16.5px] leading-relaxed text-[#55657D]">
              Pay for medical services with crypto. Fast. Secure. Accessible.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => {
                  const el = document.getElementById('home-ecosystem');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#0A2A5E] px-6 py-3.5 text-[14.5px] font-bold text-white shadow-[0_8px_20px_rgba(10,42,94,0.18)] transition-colors hover:bg-[#103B82]"
              >
                <span>Explore Ecosystem</span>
                <span aria-hidden="true">→</span>
              </button>

              <button
                onClick={() => {
                  setVideoError(false);
                  setVideoModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-[14px] border border-[#CBD5E1] bg-white px-6 py-3.5 text-[14.5px] font-bold text-[#0A2A5E] transition-colors hover:border-[#0A2A5E] hover:bg-[#F8FAFC]"
              >
                <span className="text-[#13C08A] text-xs">▶</span>
                <span>Watch Intro</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroShield3D />
          </div>
        </div>
      </section>

      {/* (b) FEATURE CARD (4 COLUMNS WITH DIVIDERS) */}
      <section>
        <div className="rounded-[20px] border border-[#E2EAF3] bg-white shadow-[0_6px_20px_rgba(10,42,94,0.04)] overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E2EAF3]">
            {/* 1. Fast Payments */}
            <div className="p-5 flex items-start gap-3.5 text-left">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold text-[#0A2A5E]">Fast Payments</h3>
                <p className="mt-1 text-[13px] leading-snug text-[#55657D]">
                  Instant &amp; seamless transactions.
                </p>
              </div>
            </div>

            {/* 2. Enhanced Security */}
            <div className="p-5 flex items-start gap-3.5 text-left">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#13C08A]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold text-[#0A2A5E]">Enhanced Security</h3>
                <p className="mt-1 text-[13px] leading-snug text-[#55657D]">
                  Powered by blockchain.
                </p>
              </div>
            </div>

            {/* 3. Global Access */}
            <div className="p-5 flex items-start gap-3.5 text-left">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold text-[#0A2A5E]">Global Access</h3>
                <p className="mt-1 text-[13px] leading-snug text-[#55657D]">
                  Healthcare for everyone, everywhere.
                </p>
              </div>
            </div>

            {/* 4. Real Utility */}
            <div className="p-5 flex items-start gap-3.5 text-left">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#13C08A]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  <path d="M7 10h2l1.5-2 2 4 1.5-2H17" />
                </svg>
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold text-[#0A2A5E]">Real Utility</h3>
                <p className="mt-1 text-[13px] leading-snug text-[#55657D]">
                  Crypto with real-world use.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* (c) VISION SECTION */}
      <section className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 sm:p-8 shadow-[0_6px_20px_rgba(10,42,94,0.04)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
          <div className="lg:col-span-7 space-y-3.5 text-left">
            <PillBadge>Our Vision</PillBadge>
            <h2 className="text-[26px] sm:text-[34px] font-extrabold tracking-[-0.03em] leading-[1.12] text-[#0A2A5E]">
              A Healthier World Powered by <span className="text-[#13C08A]">Crypto</span>
            </h2>
            <p className="text-[15px] leading-relaxed text-[#55657D]">
              To build a globally accessible healthcare ecosystem that connects digital assets with real medical services.
            </p>
            <div className="pt-1">
              <button
                onClick={() => navigateTo('about')}
                className="inline-flex items-center gap-2 rounded-[14px] bg-[#0A2A5E] px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#123D85]"
              >
                <span>Read Whitepaper</span>
                <span>→</span>
              </button>
            </div>
          </div>
          <div className="lg:col-span-5">
            <VisionDoctorHandArt />
          </div>
        </div>
      </section>

      {/* (d) ECOSYSTEM SECTION (5 TILES) */}
      <section id="home-ecosystem" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-left">
          <div className="space-y-2">
            <PillBadge>Our Ecosystem</PillBadge>
            <h2 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
              More Than Just a Coin
            </h2>
            <p className="text-[14.5px] text-[#55657D]">
              A complete healthcare ecosystem built for the future.
            </p>
          </div>
          <span className="inline-flex self-start sm:self-auto items-center gap-1.5 rounded-full bg-[#D9F7EA] px-3 py-1 text-[11.5px] font-bold text-[#0A2A5E]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#13C08A]" />
            Services In Development
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* 1. Hospitals */}
          <button
            onClick={() => navigateTo('hospitals')}
            className="group text-left rounded-[20px] border border-[#E2EAF3] bg-white p-4 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#2563EB]/50"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 6v4" />
                  <path d="M14 14h-4" />
                  <path d="M14 18h-4" />
                  <path d="M14 8h-4" />
                  <path d="M18 12h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2" />
                  <path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18" />
                </svg>
              </div>
              <span className="rounded-full bg-[#F4F8FC] px-2 py-0.5 text-[10px] font-bold text-[#55657D]">
                Coming Soon
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-extrabold text-[#0A2A5E]">Hospitals</h3>
            <p className="mt-1 text-[12px] text-[#55657D] line-clamp-2">
              Hospital bill &amp; inpatient settlement
            </p>
          </button>

          {/* 2. Pharmacies */}
          <button
            onClick={() => navigateTo('pharmacies')}
            className="group text-left rounded-[20px] border border-[#E2EAF3] bg-white p-4 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#13C08A]/50"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#13C08A] group-hover:bg-[#13C08A] group-hover:text-white transition-colors">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
                  <path d="m8.5 8.5 7 7" />
                </svg>
              </div>
              <span className="rounded-full bg-[#F4F8FC] px-2 py-0.5 text-[10px] font-bold text-[#55657D]">
                Coming Soon
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-extrabold text-[#0A2A5E]">Pharmacies</h3>
            <p className="mt-1 text-[12px] text-[#55657D] line-clamp-2">
              Prescription &amp; wellness checkout
            </p>
          </button>

          {/* 3. See a Doctor */}
          <button
            onClick={() => navigateTo('doctor')}
            className="group text-left rounded-[20px] border border-[#E2EAF3] bg-white p-4 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#2563EB]/50"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                  <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
                  <circle cx="20" cy="10" r="2" />
                </svg>
              </div>
              <span className="rounded-full bg-[#F4F8FC] px-2 py-0.5 text-[10px] font-bold text-[#55657D]">
                Coming Soon
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-extrabold text-[#0A2A5E]">See a Doctor</h3>
            <p className="mt-1 text-[12px] text-[#55657D] line-clamp-2">
              Telehealth &amp; clinic consultations
            </p>
          </button>

          {/* 4. Insurance */}
          <button
            onClick={() => navigateTo('insurance')}
            className="group text-left rounded-[20px] border border-[#E2EAF3] bg-white p-4 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#13C08A]/50"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#13C08A] group-hover:bg-[#13C08A] group-hover:text-white transition-colors">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="M12 8v8" />
                  <path d="M8 12h8" />
                </svg>
              </div>
              <span className="rounded-full bg-[#F4F8FC] px-2 py-0.5 text-[10px] font-bold text-[#55657D]">
                Coming Soon
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-extrabold text-[#0A2A5E]">Insurance</h3>
            <p className="mt-1 text-[12px] text-[#55657D] line-clamp-2">
              Coverage plans &amp; deductibles
            </p>
          </button>

          {/* 5. & More */}
          <button
            onClick={() => navigateTo('roadmap')}
            className="col-span-2 sm:col-span-1 group text-left rounded-[20px] border border-[#E2EAF3] bg-white p-4 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#0A2A5E]/50"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F4F8FC] text-[#0A2A5E] group-hover:bg-[#0A2A5E] group-hover:text-white transition-colors">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                </svg>
              </div>
              <span className="text-xs font-bold text-[#2563EB]">Roadmap →</span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-extrabold text-[#0A2A5E]">&amp; More</h3>
            <p className="mt-1 text-[12px] text-[#55657D] line-clamp-2">
              Explore full rollout phases &amp; vision
            </p>
          </button>
        </div>
      </section>

      {/* (e) LIVE MARKET BAR */}
      <section>
        <div
          onClick={() => navigateTo('markets')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && navigateTo('markets')}
          className="cursor-pointer rounded-[20px] border border-[#E2EAF3] bg-white p-4 sm:p-5 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#2563EB]/50 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5 text-left">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[16px] font-extrabold text-[#0A2A5E]">$Medicare Market</h3>
                {marketData.isDemo && (
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                    Demo Data
                  </span>
                )}
              </div>
              <p className="text-[12.5px] text-[#55657D]">View live market metrics &amp; chart</p>
            </div>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            <svg className="hidden sm:block w-24 h-9" viewBox="0 0 120 36" fill="none">
              <polyline
                fill="none"
                stroke={marketData.change24h >= 0 ? '#13C08A' : '#EF4444'}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={marketData.sparkline
                  .map(
                    (val, i) =>
                      `${(i / (marketData.sparkline.length - 1)) * 116 + 2},${34 - (val / 100) * 30}`
                  )
                  .join(' ')}
              />
            </svg>

            <div className="text-right">
              <div className="text-[17px] font-extrabold text-[#0A2A5E]">
                ${marketData.priceUsd.toFixed(5)}
              </div>
              <span
                className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  marketData.change24h >= 0
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {marketData.change24h >= 0 ? '+' : ''}
                {marketData.change24h.toFixed(2)}%
              </span>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F8FC] text-[#0A2A5E] font-bold">
              →
            </div>
          </div>
        </div>
      </section>

      {/* (f) COMMUNITY BANNER (NAVY) */}
      <section>
        <div className="rounded-[20px] bg-[#0A2A5E] p-5 sm:p-7 text-white shadow-[0_10px_28px_rgba(10,42,94,0.16)] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 text-left">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#13C08A]">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div>
              <h3 className="text-[19px] font-extrabold tracking-tight">Join Our Community</h3>
              <p className="mt-0.5 text-[13.5px] text-slate-200">
                Be part of the $Medicare movement.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-center">
            <a
              href={SITE_CONFIG.socials.telegram}
              target="_blank"
              rel="noreferrer"
              aria-label="Telegram"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white transition-transform hover:scale-105"
            >
              <BrandIcons.Telegram className="w-5 h-5" />
            </a>
            <a
              href={SITE_CONFIG.socials.x}
              target="_blank"
              rel="noreferrer"
              aria-label="X"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white transition-transform hover:scale-105"
            >
              <BrandIcons.X className="w-4 h-4" color="#000000" />
            </a>
            <button
              onClick={() => navigateTo('community')}
              aria-label="Open Community Page"
              className="ml-1 flex h-10 w-10 items-center justify-center rounded-xl bg-[#13C08A] text-[#0A2A5E] font-extrabold transition-transform hover:scale-105"
            >
              →
            </button>
          </div>
        </div>
      </section>

      {/* (g) HYPE STRIP (CONTINUOUS TICKER) */}
      <section className="overflow-hidden rounded-[16px] border border-[#E2EAF3] bg-white py-3">
        <div className="marquee-track flex whitespace-nowrap text-[12px] font-extrabold tracking-[0.14em] text-[#0A2A5E]">
          <span className="mx-4">
            HEALTHCARE MEETS CRYPTO <span className="text-[#13C08A] mx-2">•</span> REAL-WORLD UTILITY{' '}
            <span className="text-[#13C08A] mx-2">•</span> PAY HOSPITAL BILLS WITH CRYPTO{' '}
            <span className="text-[#13C08A] mx-2">•</span> BUILT FOR THE LONG RUN{' '}
            <span className="text-[#13C08A] mx-2">•</span> YOUR HEALTH. YOUR WALLET. ONE COIN.{' '}
            <span className="text-[#13C08A] mx-2">•</span> FROM THE HOSPITAL DESK TO THE BLOCKCHAIN.{' '}
            <span className="text-[#13C08A] mx-2">•</span> NOT JUST A COIN — A CURE FOR COMPLICATED PAYMENTS.{' '}
            <span className="text-[#13C08A] mx-2">•</span> EARLY BELIEVERS BUILD THE FUTURE.{' '}
            <span className="text-[#13C08A] mx-2">•</span>
          </span>
          <span className="mx-4" aria-hidden="true">
            HEALTHCARE MEETS CRYPTO <span className="text-[#13C08A] mx-2">•</span> REAL-WORLD UTILITY{' '}
            <span className="text-[#13C08A] mx-2">•</span> PAY HOSPITAL BILLS WITH CRYPTO{' '}
            <span className="text-[#13C08A] mx-2">•</span> BUILT FOR THE LONG RUN{' '}
            <span className="text-[#13C08A] mx-2">•</span> YOUR HEALTH. YOUR WALLET. ONE COIN.{' '}
            <span className="text-[#13C08A] mx-2">•</span> FROM THE HOSPITAL DESK TO THE BLOCKCHAIN.{' '}
            <span className="text-[#13C08A] mx-2">•</span> NOT JUST A COIN — A CURE FOR COMPLICATED PAYMENTS.{' '}
            <span className="text-[#13C08A] mx-2">•</span> EARLY BELIEVERS BUILD THE FUTURE.{' '}
            <span className="text-[#13C08A] mx-2">•</span>
          </span>
        </div>
      </section>

      {/* (h) HOW TO BUY (4 STEPS), ROADMAP PREVIEW, FAQ PREVIEW */}
      <section className="space-y-4">
        <div className="flex items-end justify-between text-left">
          <div>
            <PillBadge>Getting Started</PillBadge>
            <h2 className="mt-2 text-[24px] sm:text-[28px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
              How to Buy $MEDICARE
            </h2>
          </div>
          <button
            onClick={() => navigateTo('trade')}
            className="text-[13px] font-bold text-[#2563EB] hover:underline"
          >
            Open Swap →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              step: '01',
              title: 'Create a Wallet',
              desc: 'Download Phantom, MetaMask, or Trust Wallet on mobile or desktop.',
            },
            {
              step: '02',
              title: `Get ${chainInfo.symbol}`,
              desc: `Purchase ${chainInfo.symbol} on an exchange and transfer it to your wallet.`,
            },
            {
              step: '03',
              title: `Connect to ${chainInfo.dexName}`,
              desc: `Open ${chainInfo.dexName} via our Trade page with $MEDICARE pre-loaded.`,
            },
            {
              step: '04',
              title: 'Swap for $MEDICARE',
              desc: `Enter your ${chainInfo.symbol} amount, confirm the swap, and hold in your wallet.`,
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 shadow-[0_6px_20px_rgba(10,42,94,0.04)] text-left"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#D9F7EA] text-xs font-extrabold text-[#0A2A5E]">
                {item.step}
              </span>
              <h3 className="mt-3 text-[15.5px] font-extrabold text-[#0A2A5E]">{item.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#55657D]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Roadmap Preview */}
      <section className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 sm:p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-4">
        <div className="flex items-center justify-between text-left">
          <div>
            <PillBadge>Development Plan</PillBadge>
            <h2 className="mt-2 text-[22px] sm:text-[26px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
              Roadmap Preview
            </h2>
          </div>
          <button
            onClick={() => navigateTo('roadmap')}
            className="rounded-[12px] bg-[#F4F8FC] px-4 py-2 text-[12.5px] font-bold text-[#0A2A5E] hover:bg-[#E2EAF3]"
          >
            Full Roadmap →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left">
          {ROADMAP_PHASES.map((p) => (
            <div key={p.phase} className="rounded-[16px] border border-[#E2EAF3] bg-[#F8FBFF] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#2563EB]">{p.phase}</span>
                <span className="rounded-full bg-white border border-[#E2EAF3] px-2 py-0.5 text-[10px] font-bold text-[#55657D]">
                  {p.status}
                </span>
              </div>
              <h3 className="mt-2 text-[14.5px] font-extrabold text-[#0A2A5E]">{p.title}</h3>
              <p className="mt-1 text-[12px] text-[#55657D] line-clamp-2">{p.items[0]}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Preview */}
      <section className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 sm:p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-4">
        <div className="flex items-center justify-between text-left">
          <div>
            <PillBadge>Answers</PillBadge>
            <h2 className="mt-2 text-[22px] sm:text-[26px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
              Frequently Asked Questions
            </h2>
          </div>
          <button
            onClick={() => navigateTo('faq')}
            className="text-[13px] font-bold text-[#2563EB] hover:underline"
          >
            All FAQs →
          </button>
        </div>

        <div className="divide-y divide-[#E2EAF3] text-left">
          {FAQ_ITEMS.slice(0, 3).map((item, idx) => (
            <div key={item.q} className="py-3.5 first:pt-1 last:pb-1">
              <button
                onClick={() => setOpenFaqIdx(openFaqIdx === idx ? -1 : idx)}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <span className="text-[14.5px] font-bold text-[#0A2A5E]">{item.q}</span>
                <span className="text-lg font-bold text-[#2563EB]">
                  {openFaqIdx === idx ? '−' : '+'}
                </span>
              </button>
              {openFaqIdx === idx && (
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#55657D]">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );

  /* ---------------------- MARKETS PAGE ---------------------- */
  const renderMarkets = () => (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-left">
        <div>
          <PillBadge>Market Overview</PillBadge>
          <h1 className="mt-2 text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
            $Medicare Markets
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-xl bg-white border border-[#E2EAF3] px-3 py-1.5 text-xs font-bold text-[#55657D]">
            Auto-refresh in {refreshCountdown}s
          </span>
          <button
            onClick={() => void fetchMarketData()}
            disabled={isFetchingMarket}
            className="rounded-xl bg-[#0A2A5E] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#123D85]"
          >
            {isFetchingMarket ? 'Updating...' : 'Refresh Data'}
          </button>
        </div>
      </div>

      {marketData.isDemo && (
        <div className="rounded-[16px] border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 text-left">
          <strong>Demo Data Mode:</strong> No live token contract address is configured in{' '}
          <code className="font-mono bg-amber-100 px-1 rounded">SITE_CONFIG.contractAddress</code> yet.
          Figures below are illustrative placeholders.
        </div>
      )}

      <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] text-left">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#55657D]">
              {SITE_CONFIG.ticker} / USD • {chainInfo.name}
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-[36px] sm:text-[44px] font-extrabold tracking-tight text-[#0A2A5E]">
                ${marketData.priceUsd.toFixed(5)}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  marketData.change24h >= 0
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {marketData.change24h >= 0 ? '+' : ''}
                {marketData.change24h.toFixed(2)}% (24h)
              </span>
            </div>
          </div>

          <button
            onClick={() => navigateTo('trade')}
            className="rounded-[14px] bg-[#13C08A] px-5 py-2.5 text-sm font-extrabold text-[#0A2A5E]"
          >
            Swap on {chainInfo.dexName} →
          </button>
        </div>

        {/* 5m / 1h / 6h / 24h Timeframes */}
        <div className="mt-5 grid grid-cols-4 gap-2.5">
          {[
            { label: '5m', val: marketData.change5m },
            { label: '1h', val: marketData.change1h },
            { label: '6h', val: marketData.change6h },
            { label: '24h', val: marketData.change24h },
          ].map((tf) => (
            <div
              key={tf.label}
              className="rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] p-3 text-center"
            >
              <div className="text-[11px] font-bold uppercase text-[#55657D]">{tf.label}</div>
              <div
                className={`mt-1 text-sm font-extrabold ${
                  tf.val >= 0 ? 'text-[#13C08A]' : 'text-red-500'
                }`}
              >
                {tf.val >= 0 ? '+' : ''}
                {tf.val.toFixed(2)}%
              </div>
            </div>
          ))}
        </div>

        {/* Key Stats Grid */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Market Cap', value: formatUsd(marketData.marketCap) },
            { label: 'FDV', value: formatUsd(marketData.fdv) },
            { label: 'Liquidity', value: formatUsd(marketData.liquidity) },
            { label: '24h Volume', value: formatUsd(marketData.volume24h) },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-[#E2EAF3] p-3.5">
              <div className="text-xs font-medium text-[#55657D]">{stat.label}</div>
              <div className="mt-1 text-[17px] font-extrabold text-[#0A2A5E]">{stat.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* DexScreener Chart Container */}
      <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 shadow-[0_6px_20px_rgba(10,42,94,0.04)] text-left">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BrandIcons.DexScreener className="w-5 h-5" />
            <h2 className="text-[16px] font-extrabold text-[#0A2A5E]">DexScreener Live Chart</h2>
          </div>
          <span className="text-xs font-semibold text-[#55657D]">{marketData.dexId}</span>
        </div>

        {activeContract ? (
          <div className="overflow-hidden rounded-xl border border-[#E2EAF3] h-[420px]">
            <iframe
              title="DexScreener Chart"
              src={`https://dexscreener.com/${chainInfo.dexScreenerChain}/${encodeURIComponent(
                activeContract
              )}?embed=1&theme=light&trades=0&info=0`}
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FBFF] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#55657D]">
                Demo Price Action Preview
              </span>
              <span className="rounded-lg bg-white border border-[#E2EAF3] px-2.5 py-0.5 text-[11px] font-bold text-[#0A2A5E]">
                Embeds Live DexScreener Once Contract Is Set
              </span>
            </div>
            <svg viewBox="0 0 600 200" className="w-full h-48 overflow-visible">
              <defs>
                <linearGradient id="demoArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#13C08A" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#13C08A" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M0,165 L40,152 L85,158 L130,136 L175,120 L220,128 L265,104 L310,88 L355,95 L400,74 L445,62 L490,68 L535,42 L600,28 L600,195 L0,195 Z"
                fill="url(#demoArea)"
              />
              <polyline
                fill="none"
                stroke="#13C08A"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="0,165 40,152 85,158 130,136 175,120 220,128 265,104 310,88 355,95 400,74 445,62 490,68 535,42 600,28"
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );

  /* ---------------------- TRADE PAGE ---------------------- */
  const renderTrade = () => {
    const numericPay = parseFloat(payAmount) || 0;
    const simulatedNativePriceUsd =
      selectedPayToken === 'SOL' ? 170 : selectedPayToken === 'BNB' ? 610 : 3200;
    const estimatedMedicare =
      marketData.priceUsd > 0 ? (numericPay * simulatedNativePriceUsd) / marketData.priceUsd : 0;

    return (
      <div className="mx-auto max-w-xl space-y-6 pb-8">
        <div className="pt-2 text-left space-y-2">
          <PillBadge>Decentralized Swap</PillBadge>
          <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
            Trade {SITE_CONFIG.ticker}
          </h1>
          <p className="text-sm text-[#55657D]">
            Swap directly on {chainInfo.dexName} ({chainInfo.name}) with non-custodial wallet control.
          </p>
        </div>

        <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 sm:p-6 shadow-[0_8px_24px_rgba(10,42,94,0.06)] space-y-4">
          <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#55657D]">
              <span>You pay</span>
              <span>Network: {chainInfo.name}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <input
                type="number"
                min="0"
                step="any"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="0.0"
                className="w-full bg-transparent text-2xl font-extrabold text-[#0A2A5E] focus:outline-none"
              />
              <select
                value={selectedPayToken}
                onChange={(e) => setSelectedPayToken(e.target.value)}
                className="rounded-xl border border-[#E2EAF3] bg-white px-3.5 py-2 text-sm font-extrabold text-[#0A2A5E] focus:outline-none"
              >
                <option value="SOL">SOL</option>
                <option value="ETH">ETH</option>
                <option value="BNB">BNB</option>
              </select>
            </div>
          </div>

          <div className="flex justify-center -my-2 relative z-10">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2EAF3] bg-white text-[#2563EB] font-extrabold">
              ↓
            </div>
          </div>

          <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#55657D]">
              <span>You receive {SITE_CONFIG.ticker}</span>
              <span>{marketData.isDemo ? 'Demo Rate Estimate' : 'Live Market Estimate'}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div className="text-2xl font-extrabold text-[#13C08A] truncate">
                {estimatedMedicare.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2EAF3] bg-white px-3 py-1.5 text-xs font-extrabold text-[#0A2A5E]">
                <span className="h-2 w-2 rounded-full bg-[#13C08A]" />
                $MEDICARE
              </div>
            </div>
          </div>

          <a
            href={chainInfo.dexUrl(activeContract)}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-[#0A2A5E] py-4 text-[15px] font-extrabold text-white transition-colors hover:bg-[#123D85]"
          >
            <span>Open {chainInfo.dexName} Swap</span>
            <span>↗</span>
          </a>

          <div className="pt-2 border-t border-[#E2EAF3]">
            <div className="text-left text-[11px] font-bold uppercase tracking-wider text-[#55657D] mb-2.5">
              Supported DEXs &amp; Indexing
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="flex flex-col items-center gap-1 rounded-xl bg-[#F8FBFF] py-2 px-1">
                <BrandIcons.Jupiter className="w-5 h-5" />
                <span className="text-[11px] font-bold text-[#0A2A5E]">Jupiter</span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-xl bg-[#F8FBFF] py-2 px-1">
                <BrandIcons.Uniswap className="w-5 h-5" />
                <span className="text-[11px] font-bold text-[#0A2A5E]">Uniswap</span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-xl bg-[#F8FBFF] py-2 px-1">
                <BrandIcons.PancakeSwap className="w-5 h-5" />
                <span className="text-[11px] font-bold text-[#0A2A5E]">PancakeSwap</span>
              </div>
              <div className="flex flex-col items-center gap-1 rounded-xl bg-[#F8FBFF] py-2 px-1">
                <BrandIcons.DexScreener className="w-5 h-5" />
                <span className="text-[11px] font-bold text-[#0A2A5E]">DexScreener</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contract Address Box */}
        <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-3 text-left">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#0A2A5E]">
              {activeContract ? 'Official Contract Address' : 'Contract Address (Demo Placeholder)'}
            </span>
            <a
              href={chainInfo.tokenExplorerUrl(displayContract)}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-[#2563EB] hover:underline"
            >
              View Explorer ↗
            </a>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2EAF3] bg-[#F4F8FC] px-3.5 py-2.5">
            <code className="text-xs font-mono text-[#0A2A5E] truncate">{displayContract}</code>
            <button
              onClick={() => copyToClipboard(displayContract, 'Contract address copied')}
              className="shrink-0 rounded-lg bg-[#0A2A5E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#123D85]"
            >
              Copy
            </button>
          </div>
        </div>
      </div>
    );
  };

  /* ---------------------- COMMUNITY PAGE ---------------------- */
  const renderCommunity = () => {
    const shareText = encodeURIComponent(
      'Healthcare Meets Crypto. Your health. Your wallet. One coin. Check out $Medicare!'
    );
    const currentHref = typeof window !== 'undefined' ? window.location.href : '';
    const shareUrl = encodeURIComponent(currentHref);

    return (
      <div className="space-y-6 pb-8 text-left">
        <div className="pt-2 space-y-2">
          <PillBadge>Global Movement</PillBadge>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
            Join Our Community
          </h1>
          <p className="max-w-2xl text-[15px] text-[#55657D]">
            Be part of the $Medicare movement. Connect with builders, early believers, and healthcare innovators across our official channels.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              name: 'Telegram',
              handle: '@bscalphalaunch26',
              desc: 'Join real-time community discussions, launch updates, and official announcements.',
              cta: 'Join Telegram Channel',
              href: SITE_CONFIG.socials.telegram,
              Icon: BrandIcons.Telegram,
            },
            {
              name: 'X (Twitter)',
              handle: '@medicarebsc',
              desc: 'Follow ecosystem milestones, threads on healthcare blockchain utility, and news.',
              cta: 'Follow on X',
              href: SITE_CONFIG.socials.x,
              Icon: BrandIcons.X,
            },
          ].map((social) => (
            <a
              key={social.name}
              href={social.href}
              target="_blank"
              rel="noreferrer"
              className="group rounded-[20px] border border-[#E2EAF3] bg-white p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#0A2A5E]/40 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4F8FC]">
                    <social.Icon className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-bold text-[#55657D]">{social.handle}</span>
                </div>
                <h2 className="mt-4 text-[19px] font-extrabold text-[#0A2A5E]">{social.name}</h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#55657D]">{social.desc}</p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-[#2563EB]">
                <span>{social.cta}</span>
                <span>→</span>
              </div>
            </a>
          ))}
        </div>

        <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-4">
          <div>
            <h2 className="text-[20px] font-extrabold text-[#0A2A5E]">Spread the Word</h2>
            <p className="mt-1 text-sm text-[#55657D]">
              “Not just a coin — a cure for complicated payments. Early believers build the future.”
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`https://x.com/intent/tweet?text=${shareText}&url=${shareUrl}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-black px-5 py-2.5 text-xs font-bold text-white"
            >
              <BrandIcons.X className="w-3.5 h-3.5" color="#FFFFFF" />
              <span>Share on X</span>
            </a>
            <a
              href={`https://t.me/share/url?url=${shareUrl}&text=${shareText}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#26A5E4] px-5 py-2.5 text-xs font-bold text-white"
            >
              <span>Share on Telegram</span>
            </a>
            <button
              onClick={() => copyToClipboard(window.location.href, 'Website link copied')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E2EAF3] bg-[#F4F8FC] px-5 py-2.5 text-xs font-bold text-[#0A2A5E] hover:bg-[#E2EAF3]"
            >
              Copy Share Link
            </button>
          </div>
        </div>
      </div>
    );
  };

  /* ---------------------- ECOSYSTEM VERTICAL PAGES ---------------------- */
  const renderVerticalPage = (verticalId: string) => {
    const vertical = ECOSYSTEM_VERTICALS.find((v) => v.id === verticalId) || ECOSYSTEM_VERTICALS[0];
    const isSubmitted = !!waitlistSubmitted[vertical.id];

    return (
      <div className="space-y-6 pb-8 text-left">
        <button
          onClick={() => navigateTo('home')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline pt-1"
        >
          ← Back to Ecosystem
        </button>

        <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 sm:p-8 shadow-[0_6px_20px_rgba(10,42,94,0.04)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
            <div className="lg:col-span-7 space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <PillBadge>{vertical.heroTag}</PillBadge>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold text-amber-900">
                  Coming Soon — In Development
                </span>
              </div>
              <h1 className="text-[30px] sm:text-[40px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
                {vertical.title} <span className="text-[#13C08A]">× $Medicare</span>
              </h1>
              <p className="text-[15px] leading-relaxed text-[#55657D]">{vertical.summary}</p>
              <p className="text-xs font-semibold text-[#0A2A5E]">
                “Your health. Your wallet. One coin.”
              </p>
            </div>
            <div className="lg:col-span-5">
              <VisionDoctorHandArt />
            </div>
          </div>
        </div>

        {/* How It Will Work (3 Steps) */}
        <div className="space-y-3">
          <h2 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#0A2A5E]">
            How It Will Work
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {[
              {
                step: 'Step 1',
                title: 'Connect Wallet',
                desc: 'Open your preferred Web3 wallet (Phantom, MetaMask, or Trust Wallet) holding $MEDICARE.',
              },
              {
                step: 'Step 2',
                title: 'Choose Provider / Service',
                desc: `Select a participating ${vertical.title.toLowerCase()} service or scan the payment invoice.`,
              },
              {
                step: 'Step 3',
                title: 'Pay in Crypto',
                desc: 'Confirm the blockchain transaction for fast, verifiable healthcare payment settlement.',
              },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 shadow-[0_6px_20px_rgba(10,42,94,0.04)]"
              >
                <span className="rounded-lg bg-[#EFF6FF] px-3 py-1 text-xs font-extrabold text-[#2563EB]">
                  {s.step}
                </span>
                <h3 className="mt-3 text-[16px] font-extrabold text-[#0A2A5E]">{s.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#55657D]">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Key Benefits + Waitlist Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 rounded-[20px] border border-[#E2EAF3] bg-white p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-3">
            <h3 className="text-[18px] font-extrabold text-[#0A2A5E]">Designed Benefits</h3>
            <ul className="space-y-2.5">
              {vertical.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-[13.5px] text-[#55657D]">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#13C08A]" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 rounded-[20px] border border-[#E2EAF3] bg-white p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)]">
            <span className="rounded-lg bg-[#D9F7EA] px-3 py-1 text-[11px] font-extrabold text-[#0A2A5E]">
              Early Access
            </span>
            <h3 className="mt-2.5 text-[19px] font-extrabold text-[#0A2A5E]">
              Coming Soon — Join the Waitlist
            </h3>
            <p className="mt-1 text-[13px] text-[#55657D]">
              Be notified when {vertical.title.toLowerCase()} payment rails launch in your region.
            </p>

            {isSubmitted ? (
              <div className="mt-4 rounded-xl border border-[#13C08A]/40 bg-[#ECFDF5] p-4 text-sm font-bold text-[#0A2A5E]">
                You are on the {vertical.title} waitlist. We will share updates as development progresses.
              </div>
            ) : (
              <form
                onSubmit={(e) => handleWaitlistSubmit(e, vertical.id)}
                className="mt-4 flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="email"
                  required
                  value={waitlistEmails[vertical.id] || ''}
                  onChange={(e) =>
                    setWaitlistEmails((prev) => ({ ...prev, [vertical.id]: e.target.value }))
                  }
                  placeholder="Enter your email address"
                  className="flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FBFF] px-4 py-3 text-sm text-[#0A2A5E] focus:border-[#2563EB] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#0A2A5E] px-6 py-3 text-sm font-bold text-white hover:bg-[#123D85]"
                >
                  Join Waitlist
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* ---------------------- ABOUT / WHITEPAPER PAGE ---------------------- */
  const renderAbout = () => (
    <div className="mx-auto max-w-3xl space-y-6 pb-8 text-left">
      <div className="pt-2 space-y-2">
        <PillBadge>Project Introduction &amp; Whitepaper</PillBadge>
        <h1 className="text-[30px] sm:text-[40px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
          A Better Approach to <span className="text-[#13C08A]">Healthcare Payments</span>
        </h1>
      </div>

      <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 sm:p-8 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-6">
        <section className="space-y-2">
          <h2 className="text-[19px] font-extrabold text-[#0A2A5E]">The Problem</h2>
          <p className="text-[15px] leading-relaxed text-[#55657D]">
            Healthcare is one of the most essential parts of human life, yet paying for medical services can still be complicated, inconvenient, and sometimes inaccessible. We believe it&apos;s time for a better approach.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#E2EAF3]">
          <h2 className="text-[19px] font-extrabold text-[#0A2A5E]">What is $Medicare?</h2>
          <p className="text-[15px] leading-relaxed text-[#55657D]">
            $Medicare is a crypto-powered healthcare payment project being developed to bridge the gap between blockchain technology and the healthcare industry — hospital bills, consultations, pharmacy purchases and more.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#E2EAF3]">
          <h2 className="text-[19px] font-extrabold text-[#0A2A5E]">Why $Medicare?</h2>
          <p className="text-[15px] leading-relaxed text-[#55657D]">
            Healthcare is not a luxury; it&apos;s a necessity. We aren&apos;t just introducing another crypto project — we&apos;re building something that solves a real-world problem.
          </p>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] p-5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#13C08A]">
              Our Vision
            </span>
            <p className="mt-2 text-[14px] leading-relaxed text-[#0A2A5E] font-medium">
              To build a globally accessible healthcare payment ecosystem that connects digital assets with real medical services.
            </p>
          </div>
          <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] p-5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#2563EB]">
              Our Mission
            </span>
            <p className="mt-2 text-[14px] leading-relaxed text-[#0A2A5E] font-medium">
              To simplify medical payments, expand payment possibilities, and bring practical blockchain utility into one of the world&apos;s most important industries.
            </p>
          </div>
        </div>

        <section className="space-y-2 pt-4 border-t border-[#E2EAF3]">
          <h2 className="text-[19px] font-extrabold text-[#0A2A5E]">The Bigger Picture</h2>
          <p className="text-[15px] leading-relaxed text-[#55657D]">
            The future of crypto goes beyond charts, trading, and speculation. Real adoption comes when blockchain becomes useful in everyday life.
          </p>
          <p className="pt-2 text-[15px] font-extrabold italic text-[#0A2A5E]">
            “Because real-world utility should mean something.”
          </p>
        </section>
      </div>
    </div>
  );

  /* ---------------------- ROADMAP PAGE ---------------------- */
  const renderRoadmap = () => (
    <div className="space-y-6 pb-8 text-left">
      <div className="pt-2 space-y-2">
        <PillBadge>Execution Blueprint</PillBadge>
        <h1 className="text-[30px] sm:text-[38px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
          Project Roadmap
        </h1>
        <p className="text-sm text-[#55657D]">
          All milestones below represent planned development phases as we build toward practical healthcare payment utility.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ROADMAP_PHASES.map((item) => (
          <div
            key={item.phase}
            className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-[#EFF6FF] px-3.5 py-1 text-xs font-extrabold text-[#2563EB]">
                {item.phase}
              </span>
              <span className="rounded-lg bg-[#F4F8FC] px-3 py-1 text-xs font-bold text-[#55657D]">
                {item.status}
              </span>
            </div>
            <h2 className="text-[20px] font-extrabold text-[#0A2A5E]">{item.title}</h2>
            <ul className="space-y-2 pt-1">
              {item.items.map((bullet) => (
                <li key={bullet} className="flex items-start gap-2.5 text-[13.5px] text-[#55657D]">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#13C08A]" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );

  /* ---------------------- TOKENOMICS PAGE ---------------------- */
  const renderTokenomics = () => {
    const radius = 70;
    const circumference = 2 * Math.PI * radius;
    const sliceSegments = TOKENOMICS_SLICES.reduce<
      Array<(typeof TOKENOMICS_SLICES)[number] & { offsetPct: number }>
    >((acc, slice) => {
      const prevOffset =
        acc.length > 0 ? acc[acc.length - 1].offsetPct + acc[acc.length - 1].pct : 0;
      acc.push({ ...slice, offsetPct: prevOffset });
      return acc;
    }, []);

    return (
      <div className="space-y-6 pb-8 text-left">
        <div className="pt-2 space-y-2">
          <PillBadge>Token Structure</PillBadge>
          <h1 className="text-[30px] sm:text-[38px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
            Tokenomics
          </h1>
          <p className="text-sm text-[#55657D]">
            Placeholder allocation structure ready to be updated with finalized token metrics.
          </p>
        </div>

        <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 sm:p-8 shadow-[0_6px_20px_rgba(10,42,94,0.04)]">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-8">
            <div className="md:col-span-5 flex flex-col items-center">
              <div className="relative h-52 w-52">
                <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
                  {sliceSegments.map((slice) => {
                    const strokeDasharray = `${(slice.pct / 100) * circumference} ${circumference}`;
                    const strokeDashoffset = -((slice.offsetPct / 100) * circumference);
                    return (
                      <circle
                        key={slice.label}
                        cx="90"
                        cy="90"
                        r={radius}
                        fill="transparent"
                        stroke={slice.color}
                        strokeWidth="22"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-bold text-[#55657D]">Ticker</span>
                  <span className="text-base font-extrabold text-[#0A2A5E]">$MEDICARE</span>
                </div>
              </div>
            </div>

            <div className="md:col-span-7 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] p-3.5">
                  <div className="text-xs font-bold text-[#55657D]">Total Supply</div>
                  <div className="mt-1 text-sm font-extrabold text-[#0A2A5E]">
                    [Fill in Total Supply]
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] p-3.5">
                  <div className="text-xs font-bold text-[#55657D]">Transaction Tax</div>
                  <div className="mt-1 text-sm font-extrabold text-[#0A2A5E]">[Fill in Tax %]</div>
                </div>
              </div>

              <div className="space-y-2.5">
                {TOKENOMICS_SLICES.map((slice) => (
                  <div
                    key={slice.label}
                    className="flex items-center justify-between rounded-xl border border-[#E2EAF3] px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="text-sm font-bold text-[#0A2A5E]">{slice.label}</span>
                    </div>
                    <span className="rounded-lg bg-[#F4F8FC] px-2.5 py-1 text-xs font-extrabold text-[#2563EB]">
                      {slice.placeholder}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ---------------------- FAQ PAGE ---------------------- */
  const renderFaq = () => (
    <div className="mx-auto max-w-3xl space-y-6 pb-8 text-left">
      <div className="pt-2 space-y-2">
        <PillBadge>Support &amp; Clarity</PillBadge>
        <h1 className="text-[30px] sm:text-[38px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-5 sm:p-6 shadow-[0_6px_20px_rgba(10,42,94,0.04)] divide-y divide-[#E2EAF3]">
        {FAQ_ITEMS.map((item, idx) => (
          <div key={item.q} className="py-4 first:pt-1 last:pb-1">
            <button
              onClick={() => setOpenFaqIdx(openFaqIdx === idx ? -1 : idx)}
              className="flex w-full items-center justify-between gap-4 text-left"
            >
              <span className="text-[15.5px] font-extrabold text-[#0A2A5E]">{item.q}</span>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F4F8FC] text-base font-extrabold text-[#2563EB]">
                {openFaqIdx === idx ? '−' : '+'}
              </span>
            </button>
            {openFaqIdx === idx && (
              <p className="mt-2.5 text-[14px] leading-relaxed text-[#55657D]">{item.a}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  /* ---------------------- LEGAL & DMCA PAGE ---------------------- */
  const renderLegal = () => (
    <div className="mx-auto max-w-3xl space-y-6 pb-8 text-left">
      <div className="pt-2 space-y-2">
        <PillBadge>Policies &amp; Notices</PillBadge>
        <h1 className="text-[30px] sm:text-[38px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
          Legal, Disclaimers &amp; DMCA
        </h1>
      </div>

      <div className="rounded-[20px] border border-[#E2EAF3] bg-white p-6 sm:p-8 shadow-[0_6px_20px_rgba(10,42,94,0.04)] space-y-6 text-[14px] leading-relaxed text-[#55657D]">
        <section className="space-y-2">
          <h2 className="text-[18px] font-extrabold text-[#0A2A5E]">
            Non-Affiliation &amp; Risk Disclaimer
          </h2>
          <p>
            $Medicare is a cryptocurrency project and is not affiliated with, endorsed by, or connected to the U.S. Medicare program or any government agency. Crypto is volatile; nothing here is financial advice.
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#E2EAF3]">
          <h2 className="text-[18px] font-extrabold text-[#0A2A5E]">DMCA Takedown Notice</h2>
          <p>
            $Medicare respects the intellectual property rights of others. If you believe that content hosted on this website infringes upon your copyright, please submit a written DMCA takedown notice containing:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Identification of the copyrighted work claimed to have been infringed.</li>
            <li>The exact URL or location of the material on our site.</li>
            <li>Your full contact details (name, address, telephone number, and email).</li>
            <li>
              A statement of good-faith belief that use of the material is not authorized by the copyright owner, its agent, or the law.
            </li>
            <li>
              A statement under penalty of perjury that the information is accurate and you are authorized to act on behalf of the copyright owner, accompanied by your physical or electronic signature.
            </li>
          </ul>
          <p className="pt-1 font-semibold text-[#0A2A5E]">
            Designated DMCA Contact Email:{' '}
            <a href={`mailto:${SITE_CONFIG.dmcaEmail}`} className="text-[#2563EB] underline">
              {SITE_CONFIG.dmcaEmail}
            </a>
          </p>
        </section>

        <section className="space-y-2 pt-4 border-t border-[#E2EAF3]">
          <h2 className="text-[18px] font-extrabold text-[#0A2A5E]">Terms of Use &amp; Privacy</h2>
          <p>
            This website provides informational resources regarding the $Medicare decentralized ecosystem. Users interact with non-custodial third-party wallets and decentralized exchanges at their own discretion. We do not collect private keys or custody user funds. Optional waitlist emails are used solely for product launch notifications.
          </p>
          <p className="pt-1 font-semibold text-[#0A2A5E]">
            General Inquiries:{' '}
            <a href={`mailto:${SITE_CONFIG.contactEmail}`} className="text-[#2563EB] underline">
              {SITE_CONFIG.contactEmail}
            </a>
          </p>
        </section>
      </div>
    </div>
  );

  /* ---------------------- MORE HUB PAGE ---------------------- */
  const renderMore = () => (
    <div className="space-y-6 pb-8 text-left">
      <div className="pt-2 space-y-2">
        <PillBadge>Explore Directory</PillBadge>
        <h1 className="text-[28px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#0A2A5E]">
          More Pages &amp; Resources
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {[
          { id: 'about', title: 'About / Whitepaper', desc: 'Problem, Vision, Mission & Bigger Picture' },
          { id: 'roadmap', title: 'Roadmap', desc: '4 planned phases toward global healthcare adoption' },
          { id: 'tokenomics', title: 'Tokenomics', desc: 'Allocation chart, supply & tax placeholders' },
          { id: 'faq', title: 'FAQ', desc: 'Frequently asked questions & project answers' },
          { id: 'hospitals', title: 'Hospitals', desc: 'Inpatient & hospital billing payment rail (Coming Soon)' },
          { id: 'pharmacies', title: 'Pharmacies', desc: 'Prescription crypto checkout (Coming Soon)' },
          { id: 'doctor', title: 'See a Doctor', desc: 'Telehealth & clinic consultations (Coming Soon)' },
          { id: 'insurance', title: 'Insurance', desc: 'Health coverage & deductibles (Coming Soon)' },
          { id: 'legal', title: 'Legal & DMCA', desc: 'DMCA notice, Terms, Privacy & Disclaimers' },
        ].map((link) => (
          <button
            key={link.id}
            onClick={() => navigateTo(link.id)}
            className="text-left rounded-[20px] border border-[#E2EAF3] bg-white p-5 shadow-[0_6px_20px_rgba(10,42,94,0.04)] transition-colors hover:border-[#2563EB]/50"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-extrabold text-[#0A2A5E]">{link.title}</h2>
              <span className="text-sm font-bold text-[#2563EB]">→</span>
            </div>
            <p className="mt-1.5 text-[13px] text-[#55657D]">{link.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );

  /**
   * ==========================================================================
   * 6. GLOBAL LAYOUT SHELL
   * ==========================================================================
   */
  const currentTab = getBottomNavActive();

  return (
    <div className="relative min-h-screen bg-[#F4F8FC] text-[#0A2A5E] selection:bg-[#13C08A] selection:text-white overflow-x-hidden pb-24 md:pb-0">
      {/* Soft Mint (#D9F7EA) Wave Accents on the Right Edges */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-24 -right-28 h-[420px] w-[420px] rounded-full blur-[80px] opacity-80"
          style={{ backgroundColor: '#D9F7EA' }}
        />
        <div
          className="absolute top-[42%] -right-32 h-[380px] w-[380px] rounded-full blur-[85px] opacity-70"
          style={{ backgroundColor: '#D9F7EA' }}
        />
        <div
          className="absolute bottom-10 -right-20 h-[320px] w-[320px] rounded-full blur-[80px] opacity-65"
          style={{ backgroundColor: '#D9F7EA' }}
        />
      </div>

      {/* STICKY BLURRED HEADER */}
      <header className="sticky top-0 z-40 border-b border-[#E2EAF3] bg-[#F4F8FC]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-16">
          <button onClick={() => navigateTo('home')} className="focus:outline-none text-left">
            <MedicareLogo />
          </button>

          {/* Desktop Center Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-[13.5px] font-bold text-[#55657D]">
            {[
              { id: 'home', label: 'Home' },
              { id: 'markets', label: 'Markets' },
              { id: 'trade', label: 'Trade' },
              { id: 'community', label: 'Community' },
              { id: 'about', label: 'Whitepaper' },
              { id: 'roadmap', label: 'Roadmap' },
              { id: 'more', label: 'More' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`transition-colors hover:text-[#0A2A5E] ${
                  activePage === item.id ? 'text-[#2563EB]' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right: Search Icon + Navy Connect Wallet Pill Button */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Search site"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2EAF3] bg-white text-[#0A2A5E] transition-colors hover:border-[#2563EB]"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>

            <button
              onClick={() => setWalletModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#0A2A5E] px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_6px_16px_rgba(10,42,94,0.16)] transition-colors hover:bg-[#123D85]"
            >
              {wallet ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-[#13C08A]" />
                  <span>{shortenAddress(wallet.address)}</span>
                </>
              ) : (
                <>
                  <svg className="h-4 w-4 text-[#13C08A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
                    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
                  </svg>
                  <span>Connect Wallet</span>
                </>
              )}
              <svg className="h-3.5 w-3.5 opacity-80" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="5 8 10 13 15 8" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN PAGE CONTENT */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-4">
        {activePage === 'home' && renderHome()}
        {activePage === 'markets' && renderMarkets()}
        {activePage === 'trade' && renderTrade()}
        {activePage === 'community' && renderCommunity()}
        {['hospitals', 'pharmacies', 'doctor', 'insurance'].includes(activePage) &&
          renderVerticalPage(activePage)}
        {activePage === 'about' && renderAbout()}
        {activePage === 'roadmap' && renderRoadmap()}
        {activePage === 'tokenomics' && renderTokenomics()}
        {activePage === 'faq' && renderFaq()}
        {activePage === 'legal' && renderLegal()}
        {activePage === 'more' && renderMore()}
      </main>

      {/* RESPONSIVE FOOTER */}
      <footer className="relative z-10 mt-8 border-t border-[#E2EAF3] bg-white text-left">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-3">
              <MedicareLogo />
              <p className="text-sm font-bold text-[#0A2A5E]">Healthcare Meets Crypto.</p>
              <p className="text-xs italic text-[#55657D]">
                “Because real-world utility should mean something.”
              </p>
              <div className="flex items-center gap-2.5 pt-1">
                <a
                  href={SITE_CONFIG.socials.telegram}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Telegram"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2EAF3] bg-[#F4F8FC] hover:bg-white"
                >
                  <BrandIcons.Telegram className="w-4 h-4" />
                </a>
                <a
                  href={SITE_CONFIG.socials.x}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="X"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2EAF3] bg-[#F4F8FC] hover:bg-white"
                >
                  <BrandIcons.X className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs">
              <div className="space-y-2.5">
                <div className="font-extrabold uppercase tracking-wider text-[#0A2A5E]">Platform</div>
                <ul className="space-y-2 font-semibold text-[#55657D]">
                  <li>
                    <button onClick={() => navigateTo('home')} className="hover:text-[#2563EB]">
                      Home
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('markets')} className="hover:text-[#2563EB]">
                      Markets
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('trade')} className="hover:text-[#2563EB]">
                      Trade
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('community')} className="hover:text-[#2563EB]">
                      Community
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <div className="font-extrabold uppercase tracking-wider text-[#0A2A5E]">Ecosystem</div>
                <ul className="space-y-2 font-semibold text-[#55657D]">
                  <li>
                    <button onClick={() => navigateTo('hospitals')} className="hover:text-[#2563EB]">
                      Hospitals
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('pharmacies')} className="hover:text-[#2563EB]">
                      Pharmacies
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('doctor')} className="hover:text-[#2563EB]">
                      See a Doctor
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('insurance')} className="hover:text-[#2563EB]">
                      Insurance
                    </button>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <div className="font-extrabold uppercase tracking-wider text-[#0A2A5E]">Resources</div>
                <ul className="space-y-2 font-semibold text-[#55657D]">
                  <li>
                    <button onClick={() => navigateTo('about')} className="hover:text-[#2563EB]">
                      About / Whitepaper
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('roadmap')} className="hover:text-[#2563EB]">
                      Roadmap
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('tokenomics')} className="hover:text-[#2563EB]">
                      Tokenomics
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('faq')} className="hover:text-[#2563EB]">
                      FAQ
                    </button>
                  </li>
                  <li>
                    <button onClick={() => navigateTo('legal')} className="hover:text-[#2563EB]">
                      Legal &amp; DMCA
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E2EAF3] pt-6 space-y-2 text-[11.5px] leading-relaxed text-[#55657D]">
            <p>
              $Medicare is a cryptocurrency project and is not affiliated with, endorsed by, or connected to the U.S. Medicare program or any government agency. Crypto is volatile; nothing here is financial advice.
            </p>
            <p className="font-semibold text-[#0A2A5E]">
              © {new Date().getFullYear()} $Medicare. All rights reserved.
            </p>
          </div>
        </div>
      </footer>

      {/* FIXED WHITE MOBILE BOTTOM NAVIGATION WITH BLUE ACTIVE UNDERLINE BAR */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 rounded-t-[20px] border-t border-[#E2EAF3] bg-white px-2 pt-2 pb-3 shadow-[0_-6px_24px_rgba(10,42,94,0.08)]"
      >
        <div className="grid grid-cols-5 items-center text-center">
          {[
            {
              id: 'home',
              label: 'Home',
              icon: (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              ),
            },
            {
              id: 'markets',
              label: 'Markets',
              icon: (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
              ),
            },
            {
              id: 'trade',
              label: 'Trade',
              icon: (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="17 1 21 5 17 9" />
                  <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                  <polyline points="7 23 3 19 7 15" />
                  <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                </svg>
              ),
            },
            {
              id: 'community',
              label: 'Community',
              icon: (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              ),
            },
            {
              id: 'more',
              label: 'More',
              icon: (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="3" width="7" height="7" rx="1.5" />
                  <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  <rect x="3" y="14" width="7" height="7" rx="1.5" />
                </svg>
              ),
            },
          ].map((tab) => {
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigateTo(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
                  isActive ? 'text-[#2563EB]' : 'text-[#55657D]'
                }`}
              >
                {tab.icon}
                <span className={`text-[11px] ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                  {tab.label}
                </span>
                {isActive && <span className="mt-0.5 h-[3px] w-7 rounded-full bg-[#2563EB]" />}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ===================================================================== */}
      {/* CONNECT WALLET MODAL                                                  */}
      {/* ===================================================================== */}
      {walletModalOpen && (
        <div
          onClick={() => setWalletModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06152D]/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[20px] border border-[#E2EAF3] bg-white p-5 sm:p-6 shadow-2xl space-y-5 text-left"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#13C08A]" />
                <h2 className="text-[18px] font-extrabold text-[#0A2A5E]">
                  {wallet ? 'Connected Wallet' : 'Connect Wallet'}
                </h2>
              </div>
              <button
                onClick={() => setWalletModalOpen(false)}
                className="rounded-lg bg-[#F4F8FC] px-3 py-1.5 text-xs font-bold text-[#0A2A5E] hover:bg-[#E2EAF3]"
              >
                Close
              </button>
            </div>

            {wallet ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-[#E2EAF3] bg-[#F8FBFF] px-4 py-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#55657D]">
                      Provider
                    </div>
                    <div className="text-sm font-extrabold text-[#0A2A5E]">{wallet.provider}</div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold ${
                      wallet.isDemo
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-[#DCFCE7] text-[#15803D]'
                    }`}
                  >
                    {wallet.isDemo ? 'Preview Session' : chainInfo.name}
                  </span>
                </div>

                <div className="rounded-xl border border-[#E2EAF3] bg-[#F4F8FC] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#55657D]">
                    <span>Wallet Address</span>
                    <a
                      href={chainInfo.explorerUrl(wallet.address)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#2563EB] hover:underline"
                    >
                      Explorer ↗
                    </a>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-xs font-mono text-[#0A2A5E] truncate">
                      {wallet.address}
                    </code>
                    <button
                      onClick={() => copyToClipboard(wallet.address, 'Wallet address copied')}
                      className="shrink-0 rounded-lg bg-[#0A2A5E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#123D85]"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#E2EAF3] p-3.5">
                    <div className="text-[11px] font-bold text-[#55657D]">
                      {chainInfo.symbol} Balance
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#0A2A5E]">
                      {wallet.nativeBalance}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E2EAF3] p-3.5">
                    <div className="text-[11px] font-bold text-[#55657D]">
                      {SITE_CONFIG.ticker}
                    </div>
                    <div className="mt-1 text-sm font-extrabold text-[#13C08A]">
                      {wallet.medicareBalance}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleDisconnectWallet}
                  className="w-full rounded-[14px] border border-red-200 bg-red-50 py-3 text-xs font-extrabold text-red-700 transition-colors hover:bg-red-100"
                >
                  Disconnect Wallet
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-[#55657D]">
                  Connect a non-custodial wallet to interact with {SITE_CONFIG.projectName} on{' '}
                  <strong className="text-[#0A2A5E]">{chainInfo.name}</strong>.
                </p>

                <div className="space-y-2.5">
                  {[
                    {
                      name: 'MetaMask',
                      subtitle: 'Browser extension & mobile app',
                      badge: SITE_CONFIG.chain !== 'solana' ? 'Recommended' : null,
                      Icon: BrandIcons.MetaMask,
                    },
                    {
                      name: 'Trust Wallet',
                      subtitle: 'Multi-chain mobile & browser wallet',
                      badge: null,
                      Icon: BrandIcons.TrustWallet,
                    },
                    {
                      name: 'Phantom',
                      subtitle: 'Solana & multi-chain Web3 wallet',
                      badge: SITE_CONFIG.chain === 'solana' ? 'Recommended' : null,
                      Icon: BrandIcons.Phantom,
                    },
                  ].map((item) => (
                    <button
                      key={item.name}
                      onClick={() => void handleConnectProvider(item.name)}
                      className="flex w-full items-center justify-between rounded-[16px] border border-[#E2EAF3] bg-[#F8FBFF] p-3.5 text-left transition-colors hover:border-[#2563EB]/50 hover:bg-white"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#E2EAF3]">
                          <item.Icon className="w-7 h-7" />
                        </div>
                        <div>
                          <div className="text-sm font-extrabold text-[#0A2A5E]">{item.name}</div>
                          <div className="text-[11.5px] text-[#55657D]">{item.subtitle}</div>
                        </div>
                      </div>
                      {item.badge ? (
                        <span className="rounded-full bg-[#D9F7EA] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0A2A5E]">
                          {item.badge}
                        </span>
                      ) : (
                        <span className="text-sm font-bold text-[#2563EB]">→</span>
                      )}
                    </button>
                  ))}
                </div>

                <p className="pt-1 text-[11px] leading-relaxed text-[#55657D]">
                  Non-custodial connection. We never ask for private keys or recovery phrases.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SITE SEARCH MODAL                                                     */}
      {/* ===================================================================== */}
      {searchOpen && (
        <div
          onClick={() => setSearchOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#06152D]/75 p-4 pt-16 sm:pt-24"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[20px] border border-[#E2EAF3] bg-white p-4 sm:p-5 shadow-2xl space-y-3 text-left"
          >
            <div className="flex items-center gap-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FBFF] px-3.5 py-2.5 focus-within:border-[#2563EB]">
              <svg
                className="h-4 w-4 shrink-0 text-[#55657D]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pages, ecosystem, roadmap, FAQ..."
                className="w-full bg-transparent text-sm font-medium text-[#0A2A5E] placeholder:text-[#55657D] focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-bold text-[#55657D] hover:text-[#0A2A5E]"
                >
                  Clear
                </button>
              )}
              <button
                onClick={() => setSearchOpen(false)}
                className="rounded-lg bg-white border border-[#E2EAF3] px-2.5 py-1 text-[11px] font-bold text-[#0A2A5E] hover:bg-[#F4F8FC]"
              >
                Esc
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto divide-y divide-[#E2EAF3]">
              {searchResults.length > 0 ? (
                searchResults.map((res) => (
                  <button
                    key={`${res.page}-${res.title}`}
                    onClick={() => navigateTo(res.page)}
                    className="flex w-full items-start justify-between gap-3 py-3 px-1 text-left transition-colors hover:bg-[#F8FBFF] rounded-lg"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-extrabold text-[#2563EB]">
                          {res.category}
                        </span>
                        <span className="text-sm font-extrabold text-[#0A2A5E]">{res.title}</span>
                      </div>
                      <p className="text-xs text-[#55657D] line-clamp-2">{res.snippet}</p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-[#2563EB] pt-1">→</span>
                  </button>
                ))
              ) : (
                <div className="py-8 text-center text-xs font-semibold text-[#55657D]">
                  No results matched &ldquo;{searchQuery}&rdquo;. Try searching Roadmap, Hospitals, or Trade.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* WATCH INTRO HTML5 VIDEO MODAL                                         */}
      {/* ===================================================================== */}
      {videoModalOpen && (
        <div
          onClick={() => setVideoModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06152D]/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[20px] border border-[#E2EAF3] bg-white p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#13C08A]" />
                <span className="text-sm font-extrabold text-[#0A2A5E]">
                  $Medicare — Healthcare Meets Crypto
                </span>
              </div>
              <button
                onClick={() => setVideoModalOpen(false)}
                className="rounded-lg bg-[#F4F8FC] px-3 py-1 text-xs font-bold text-[#0A2A5E] hover:bg-[#E2EAF3]"
              >
                Close
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-[#06152D] relative">
              {!videoError ? (
                <video
                  src={SITE_CONFIG.introVideoSrc}
                  controls
                  autoPlay
                  playsInline
                  onError={() => setVideoError(true)}
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-white space-y-2">
                  <div className="text-sm font-extrabold text-[#13C08A]">
                    Crypto Health Pay — Commercial Preview
                  </div>
                  <p className="max-w-md text-xs text-slate-300 leading-relaxed">
                    Place <code className="bg-white/10 px-1.5 py-0.5 rounded font-mono">video_1.mp4</code> in your <code className="bg-white/10 px-1.5 py-0.5 rounded font-mono">public/</code> folder to play the intro video.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#0A2A5E] px-5 py-2.5 text-xs font-bold text-white shadow-lg flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#13C08A]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
