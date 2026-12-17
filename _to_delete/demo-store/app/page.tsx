import Link from "next/link";
import { formatPrice, products } from "@/lib/products";

const roastColor = { Light: "#d9a55b", Medium: "#9a5b2c", Dark: "#3b2216" };

export default function Home() {
  return (
    <main>
      <section className="hero">
        <h1>Specialty coffee, roasted in Islamabad every Monday.</h1>
        <p>Free delivery on orders over Rs 3,000. Questions about beans, brewing or your order? Ask the assistant in the corner.</p>
        {!process.env.NEXT_PUBLIC_ONECLICK_KEY && (
          <div className="banner">
            The chat is off. Create a project in the OneClick dashboard, then put its public key in <code>apps/demo-store/.env.local</code> as <code>NEXT_PUBLIC_ONECLICK_KEY</code> and restart.
          </div>
        )}
      </section>
      <section className="grid">
        {products.map((p) => (
          <Link key={p.slug} href={`/products/${p.slug}`} className="card">
            <div className="swatch" style={{ background: roastColor[p.roast] }} />
            <h3>{p.name}</h3>
            <div className="meta">{p.origin}, {p.roast.toLowerCase()} roast</div>
            <div className="meta">{p.notes}</div>
            <div className="price">{formatPrice(p.price)}{p.inStock ? "" : " (sold out)"}</div>
          </Link>
        ))}
      </section>
    </main>
  );
}
