import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin/', '/burger/', '/checkout/', '/cart/', '/my-orders/', '/wishlist/'],
    },
    sitemap: 'https://www.foreverjewells.com/sitemap.xml',
  };
}
