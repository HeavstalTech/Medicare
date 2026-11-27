import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: '$Medicare | Healthcare Meets Crypto',
    template: '%s | $Medicare',
  },
  description:
    'Discover $Medicare, a crypto-powered healthcare payment project connecting digital assets with real-world medical services.',
  applicationName: '$Medicare',
  generator: 'Next.js',
  keywords: ['Medicare', 'healthcare payments', 'BSC', 'BNB Smart Chain', 'blockchain', 'crypto healthcare'],
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#F4F8FC',
  width: 'device-width',
  initialScale: 1,
  userScalable: true,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={plusJakarta.className}>
      <body className="antialiased bg-[#F4F8FC] text-[#0A2A5E]">
        {children}
      </body>
    </html>
  )
}
