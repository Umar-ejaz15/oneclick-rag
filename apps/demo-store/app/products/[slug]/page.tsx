import { notFound } from "next/navigation";
import { formatPrice, products } from "@/lib/products";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = products.find((x) => x.slug === slug);
  if (!product) notFound();
  return (
    <main className="page">
      <h1>{product.name}</h1>
      <p><strong>{formatPrice(product.price)}</strong> for {product.weight}. {product.inStock ? "In stock, roasted this week." : "Sold out. The next roast is on Monday."}</p>
      <h2>Tasting notes</h2>
      <p>{product.notes}.</p>
      <h2>About this coffee</h2>
      <p>{product.description}</p>
      <h2>Origin and roast</h2>
      <p>{product.origin}. {product.roast} roast.</p>
    </main>
  );
}
