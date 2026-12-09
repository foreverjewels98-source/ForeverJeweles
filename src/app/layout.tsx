import type { Metadata } from "next";
import Script from "next/script";
import { Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import CartDrawer from "@/components/cart/CartDrawer";
import { CartProvider } from "@/context/CartContext";
import { ProductProvider } from "@/context/ProductContext";
import { CurrencyProvider } from "@/context/CurrencyContext";
import RegionalSettingsModal from "@/components/common/RegionalSettingsModal";
import { MessageCircle } from "lucide-react";
import FlyToCartAnimation from "@/components/layout/FlyToCartAnimation";
import WhatsAppWidget from "@/components/layout/WhatsAppWidget";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-cormorant-garamond",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.foreverjewells.com'),
  title: {
    default: "ForeverJewells | Best Jeweler in India for Moissanite & Fine Jewelry",
    template: "%s | ForeverJewells",
  },
  description: "ForeverJewells is India's premier destination for GRA-certified VVS1 D-Color Moissanite solitaire rings, BIS hallmarked 14K & 18K gold, and 925 sterling silver fine jewelry. 100% Lifetime Buyback & free insured delivery across India & worldwide.",
  keywords: [
    "foreverjewells",
    "forever jewells",
    "forever jewels",
    "foreverjewels",
    "forever jewel",
    "foreverjewells.com",
    "best jeweler in india",
    "best jeweller in india",
    "best moissanite jewelry in india",
    "best online jewelry store india",
    "moissanite engagement rings india",
    "solitaire rings jaipur",
    "certified vvs1 moissanite rings",
    "bespoke fine jewelry india",
    "925 sterling silver rings india",
    "bis hallmarked gold rings",
  ],
  authors: [
    { name: "ForeverJewells" }
  ],
  creator: "ForeverJewells",
  publisher: "ForeverJewells",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: "ForeverJewells | Best Jeweler in India for Moissanite & Fine Jewelry",
    description: "Discover GRA-certified VVS1 D-Color Moissanite solitaire rings, eternity bands, and handcrafted fine jewelry by ForeverJewells. Free insured delivery across India.",
    url: "https://www.foreverjewells.com",
    siteName: "ForeverJewells",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/images/diamond_shapes_banner.jpg",
        width: 1200,
        height: 630,
        alt: "ForeverJewells Moissanite Jewelry India",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ForeverJewells | Best Jeweler in India for Moissanite & Fine Jewelry",
    description: "Certified VVS1 D-Color Moissanite & BIS hallmarked gold jewelry handcrafted in Jaipur by ForeverJewells.",
    images: ["/images/diamond_shapes_banner.jpg"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.foreverjewells.com/#website",
      "url": "https://www.foreverjewells.com",
      "name": "ForeverJewells",
      "alternateName": [
        "Forever Jewells",
        "Forever Jewels",
        "ForeverJewels",
        "Forever Jewell",
        "foreverjewells.com"
      ],
      "description": "Certified VVS1 D-Color Moissanite Solitaire Rings & Bespoke Fine Jewelry in India",
      "potentialAction": {
        "@type": "SearchAction",
        "target": {
          "@type": "EntryPoint",
          "urlTemplate": "https://www.foreverjewells.com/search?q={search_term_string}"
        },
        "query-input": "required name=search_term_string"
      }
    },
    {
      "@type": "JewelryStore",
      "@id": "https://www.foreverjewells.com/#organization",
      "name": "ForeverJewells",
      "alternateName": [
        "Forever Jewells",
        "Forever Jewels",
        "ForeverJewels",
        "Forever Jewell",
        "ForeverJewellStudio"
      ],
      "url": "https://www.foreverjewells.com",
      "logo": "https://www.foreverjewells.com/images/logo.jpg",
      "image": "https://www.foreverjewells.com/images/diamond_shapes_banner.jpg",
      "description": "Handcrafted GRA-certified VVS1 D-Color Moissanite solitaire rings, bridal sets, wedding bands, and BIS hallmarked gold fine jewelry from Jaipur, India.",
      "telephone": "+91-98289-30454",
      "email": "Foreverjewels98@gmail.com",
      "address": {
        "@type": "PostalAddress",
        "addressLocality": "Jaipur",
        "addressRegion": "Rajasthan",
        "addressCountry": "IN"
      },
      "areaServed": [
        { "@type": "Country", "name": "India" },
        { "@type": "Place", "name": "Worldwide" }
      ],
      "priceRange": "₹₹₹",
      "currenciesAccepted": "INR, USD, GBP, EUR",
      "paymentAccepted": "UPI, Credit Card, Debit Card, NetBanking",
      "knowsAbout": [
        "Moissanite Engagement Rings",
        "Solitaire Diamond Alternatives",
        "925 Sterling Silver Jewelry",
        "14K and 18K Solid Gold Fine Jewelry",
        "Custom Bespoke Jewelry Design"
      ],
      "sameAs": [
        "https://www.instagram.com/foreverjewellstudio/"
      ]
    }
  ]
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable} overflow-x-hidden max-w-full`}>
      <body className="min-h-screen flex flex-col font-sans bg-[#FFF0F5] text-[#18181B] selection:bg-[#D39EAA] selection:text-white antialiased overflow-x-hidden max-w-full w-full">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <div id="google_translate_element" style={{ display: 'none' }}></div>
        <Script
          src="https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit"
          strategy="afterInteractive"
        />
        <Script id="google-translate-init" strategy="afterInteractive">
          {`
            function googleTranslateElementInit() {
              new google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'google_translate_element');
            }
          `}
        </Script>
        <Script id="dev-credits" strategy="afterInteractive">
          {`console.log("%c Crafted & Developed by Aman Singh & Ayush Choudhary ", "background: #18181B; color: #D39EAA; font-size: 13px; font-weight: bold; padding: 6px 12px; border-radius: 6px; border: 1px solid #D39EAA;");`}
        </Script>
        <ProductProvider>
          <CurrencyProvider>
            <CartProvider>
              <Header />
              <RegionalSettingsModal />
              <CartDrawer />
              <FlyToCartAnimation />
              <main className="flex-grow pt-[84px] md:pt-[112px] overflow-x-hidden w-full max-w-full">
                {children}
              </main>
              <Footer />
              <WhatsAppWidget />
            </CartProvider>
          </CurrencyProvider>
        </ProductProvider>
      </body>
    </html>
  );
}
