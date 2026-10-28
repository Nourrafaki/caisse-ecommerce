export type CategoryRef = {
  name: string;
  slug: string;
};

export type Category = CategoryRef & {
  id: number;
  description: string;
  parent: number | null;
  product_count: number;
};

export type ProductImage = {
  id: number;
  image: string;
  alt_text: string;
};

/** Les prix arrivent en chaîne décimale ("6900.00") pour ne jamais perdre de précision. */
export type ProductSummary = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  short_description: string;
  price: string;
  compare_at_price: string | null;
  in_stock: boolean;
  is_featured: boolean;
  category: CategoryRef;
  image: ProductImage | null;
};

export type ProductDetail = ProductSummary & {
  description: string;
  specifications: Record<string, string>;
  warranty_months: number;
  stock: number;
  images: ProductImage[];
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};
