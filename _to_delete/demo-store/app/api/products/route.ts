import { products } from "@/lib/products";

/** The dashboard can sync this as a "JSON API" knowledge source */
export function GET() {
  return Response.json({ data: { items: products } });
}
