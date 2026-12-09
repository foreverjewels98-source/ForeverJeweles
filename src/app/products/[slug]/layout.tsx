import type { Metadata } from 'next';
import { getProductBySlug } from '@/lib/data';

type Props = {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    return {
      title: 'Fine Moissanite Jewelry',
      alternates: {
        canonical: `https://www.foreverjewells.com/products/${slug}`,
      },
    };
  }

  const title = product.metaTitle || product.name;
  const description =
    product.metaDescription ||
    `${product.name} — Handcrafted ${product.metal} with ${product.carat} ${product.clarity} ${product.colorGrade} Moissanite. ${product.certification}. Free insured delivery across India by ForeverJewells.`;
  const imageUrl = product.images?.[0] || 'https://www.foreverjewells.com/images/ai_ring1_front.jpg';

  return {
    title,
    description: description.slice(0, 160),
    keywords: [
      product.name,
      product.category,
      product.shape,
      product.metal,
      'ForeverJewells',
      'Forever Jewells India',
      'Moissanite Ring India',
      ...(product.tags || []),
    ],
    alternates: {
      canonical: `https://www.foreverjewells.com/products/${product.slug}`,
    },
    openGraph: {
      title,
      description: description.slice(0, 160),
      url: `https://www.foreverjewells.com/products/${product.slug}`,
      siteName: 'ForeverJewells',
      type: 'website',
      images: [
        {
          url: imageUrl,
          width: 1000,
          height: 1000,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: description.slice(0, 160),
      images: [imageUrl],
    },
  };
}

export default async function ProductLayout({ params, children }: Props) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  const productJsonLd = product
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Product',
            name: product.name,
            image: product.images?.length ? product.images : ['https://www.foreverjewells.com/images/ai_ring1_front.jpg'],
            description: product.description,
            sku: product.sku || product.id,
            brand: {
              '@type': 'Brand',
              name: 'ForeverJewells',
            },
            offers: {
              '@type': 'Offer',
              url: `https://www.foreverjewells.com/products/${product.slug}`,
              priceCurrency: 'INR',
              price: product.price,
              availability:
                product.stockStatus === 'out_of_stock'
                  ? 'https://schema.org/OutOfStock'
                  : 'https://schema.org/InStock',
              seller: {
                '@type': 'Organization',
                name: 'ForeverJewells',
              },
            },
            ...(product.reviewsCount > 0
              ? {
                  aggregateRating: {
                    '@type': 'AggregateRating',
                    ratingValue: product.rating || 4.9,
                    reviewCount: product.reviewsCount,
                  },
                }
              : {}),
          },
          {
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
                name: product.category,
                item: `https://www.foreverjewells.com/category/${product.category}`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: product.name,
                item: `https://www.foreverjewells.com/products/${product.slug}`,
              },
            ],
          },
        ],
      }
    : null;

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
        />
      )}
      {children}
    </>
  );
}

