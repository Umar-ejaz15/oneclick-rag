export type Product = { id: number; slug: string; name: string; origin: string; roast: "Light" | "Medium" | "Dark"; price: number; weight: string; notes: string; description: string; inStock: boolean };

export const products: Product[] = [
  { id: 1, slug: "hunza-sunrise", name: "Hunza Sunrise", origin: "Ethiopia, Yirgacheffe", roast: "Light", price: 2400, weight: "250 g", notes: "Jasmine, lemon, black tea", description: "A bright washed Ethiopian coffee. Best as pour-over or AeroPress. Our most popular bag for people new to specialty coffee.", inStock: true },
  { id: 2, slug: "karakoram-night", name: "Karakoram Night", origin: "Brazil, Cerrado", roast: "Dark", price: 2100, weight: "250 g", notes: "Dark chocolate, molasses, roasted nuts", description: "Heavy body and low acidity. Made for espresso, moka pot and milk drinks like flat whites.", inStock: true },
  { id: 3, slug: "swat-valley-blend", name: "Swat Valley Blend", origin: "Colombia and Guatemala", roast: "Medium", price: 2250, weight: "250 g", notes: "Caramel, red apple, cocoa", description: "Our house blend, balanced for every brew method. Also sold in 1 kg bags for offices.", inStock: true },
  { id: 4, slug: "decaf-moonlight", name: "Decaf Moonlight", origin: "Colombia, Huila (Swiss Water)", roast: "Medium", price: 2600, weight: "250 g", notes: "Brown sugar, orange, almond", description: "Decaffeinated with the chemical-free Swiss Water process. 99.9% caffeine free.", inStock: false },
  { id: 5, slug: "cold-brew-pack", name: "Cold Brew Pack", origin: "Brazil and Ethiopia", roast: "Medium", price: 1900, weight: "4 x 60 g filter packs", notes: "Cola, cherry, chocolate", description: "Drop one pack in 1 litre of water, leave it in the fridge for 16 hours, remove the pack and serve over ice.", inStock: true },
];

export const formatPrice = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;
