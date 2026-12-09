import type { Metadata } from 'next';

const CATEGORY_SEO: Record<string, { title: string; description: string }> = {
  rings: {
    title: 'Moissanite Solitaire & Engagement Rings in India',
    description:
      'Shop GRA-certified VVS1 D-Color Moissanite solitaire engagement rings in 925 Sterling Silver and 14K/18K BIS Hallmarked Gold at ForeverJewells India.',
  },
  band: {
    title: 'Moissanite Eternity & Wedding Bands',
    description:
      'Explore handcrafted eternity, half-eternity, and contoured wedding bands in solid gold and 925 silver by ForeverJewells.',
  },
  'ring-set': {
    title: 'Bridal Ring Sets & Stacking Crown Sets',
    description:
      'Handcrafted bridal solitaire ring sets with matching contoured crown and wedding bands from ForeverJewells.',
  },
  necklace: {
    title: 'Moissanite & Gemstone Necklaces',
    description:
      'Fine moissanite and natural gemstone necklaces crafted in 925 sterling silver and solid gold by ForeverJewells India.',
  },
  pendant: {
    title: 'Solitaire Moissanite & Gemstone Pendants',
    description:
      'Timeless certified solitaire pendants on Italian 925 silver and 18K gold chains at ForeverJewells.',
  },
  'lesbian-ring': {
    title: 'Sculptural Couple & Pride Rings',
    description:
      'Art Deco sculptural couple kiss rings and pride commitment rings in solid gold and sterling silver by ForeverJewells.',
  },
  earrings: {
    title: 'Moissanite Stud & Drop Earrings',
    description:
      'Certified VVS1 D-Color moissanite stud and drop earrings crafted for everyday luxury at ForeverJewells India.',
  },
  bracelet: {
    title: 'Tennis & Fine Gemstone Bracelets',
    description:
      'Hand-set moissanite tennis bracelets and natural gemstone bracelets from ForeverJewells Jaipur.',
  },
  'nose-ring': {
    title: 'Fine Nose Pins & Moissanite Nose Rings',
    description:
      'Dainty handcrafted 925 silver and solid gold nose pins & rings at ForeverJewells India.',
  },
  'belly-rings': {
    title: 'Designer Belly & Navel Rings',
    description:
      'Handcrafted fine moissanite and gemstone navel jewelry by ForeverJewells.',
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const fallbackName = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const seo = CATEGORY_SEO[slug] || {
    title: `${fallbackName} Collection`,
    description: `Explore handcrafted ${fallbackName} in certified VVS1 Moissanite, 925 Sterling Silver, and 14K/18K Gold at ForeverJewells India.`,
  };

  return {
    title: seo.title,
    description: seo.description,
    alternates: {
      canonical: `https://www.foreverjewells.com/category/${slug}`,
    },
    openGraph: {
      title: `${seo.title} | ForeverJewells`,
      description: seo.description,
      url: `https://www.foreverjewells.com/category/${slug}`,
      siteName: 'ForeverJewells',
      type: 'website',
    },
  };
}

export default async function CategoryLayout({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
}) {
  const { slug } = await params;
  const fallbackName = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const seo = CATEGORY_SEO[slug];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://www.foreverjewells.com',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: seo?.title || fallbackName,
        item: `https://www.foreverjewells.com/category/${slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {children}
    </>
  );
}

