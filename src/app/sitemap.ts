import { MetadataRoute } from 'next';
import { products } from '@/lib/data';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://www.foreverjewells.com';

  // Start with full static catalog (281+ products) and merge any newly added DB products
  const slugSet = new Set<string>(products.map((p) => p.slug).filter(Boolean));
  try {
    const { prisma } = await import('@/lib/prisma');
    const dbSlugs = await prisma.product.findMany({ select: { slug: true } });
    for (const row of dbSlugs) {
      if (row.slug) slugSet.add(row.slug);
    }
  } catch {
    // Fallback cleanly to static catalog when DB is unavailable during build
  }

  const productUrls: MetadataRoute.Sitemap = Array.from(slugSet).map((slug) => ({
    url: `${baseUrl}/products/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const categoryUrls: MetadataRoute.Sitemap = [
    'rings',
    'band',
    'ring-set',
    'necklace',
    'pendant',
    'earrings',
    'bracelet',
    'lesbian-ring',
    'nose-ring',
    'belly-rings',
  ].map((cat) => ({
    url: `${baseUrl}/category/${cat}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.75,
  }));

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/shop`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    ...categoryUrls,
    ...productUrls,
  ];
}
