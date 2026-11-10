// Sample data for UI screens that are not yet connected to the backend.
// Replace these with API calls as each screen is integrated.
import rev1 from '../assets/rev1.png';
import rev2 from '../assets/rev2.png';
import rev3 from '../assets/rev3.png';
import rev4 from '../assets/rev4.png';
import Tshirt from '../assets/T-shirt.svg';
import dress from '../assets/Dress.svg';
import watch from '../assets/Watch.svg';
import fork from '../assets/Fork and knife with plate.svg';
import soccer from '../assets/Soccer ball.svg';
import books from '../assets/Books.svg';
import home from '../assets/Shallow pan of food.svg';
import health from '../assets/Stethoscope.svg';
import mobile from '../assets/Mobile phone.svg';
import laptop from '../assets/Laptop.svg';
import desktop from '../assets/Desktop computer.svg';
import headphone from '../assets/Headphone.svg';
import jewelry from '../assets/Ring.svg';
import catCar from '../assets/Catalog/Taxi.svg';
import catBaby from '../assets/Catalog/Baby.svg';
import catBeauty from '../assets/Catalog/Beauty.svg';
import catHealth from '../assets/Catalog/Stethoscope.svg';
import catHome from '../assets/Catalog/Home.svg';
import catLuggage from '../assets/Catalog/Luggage.svg';
import catMen from '../assets/Catalog/Men.svg';
import catWomen from '../assets/Catalog/Women.svg';
import catPet from '../assets/Catalog/Pet.svg';
import { formatMoney } from '../config/store';

/** Price in the store's currency (Admin → Settings → Store), e.g. "KSh 1,250.00". */
export const formatKsh = (n: number) => formatMoney(n, 2);

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export interface CategoryItem {
  name: string;
  slug: string;
  icon: string;
  subcategories: string[];
}

const cat = (name: string, icon: string, subcategories: string[]): CategoryItem => ({
  name, slug: slugify(name), icon, subcategories,
});

export const categories: CategoryItem[] = [
  cat('Men Clothes', Tshirt, ['T-Shirts', 'Shirts', 'Hoodies', 'Trousers', 'Shoes']),
  cat('Women Clothes', dress, ['Dresses', 'Tops', 'Skirts', 'Handbags', 'Shoes']),
  cat('Watches', watch, ['Smart Watches', 'Men Watches', 'Women Watches']),
  cat('Home Appliances', fork, ['Kitchen', 'Cookers', 'Fridges', 'Washing Machines']),
  cat('Sports', soccer, ['Football', 'Fitness', 'Outdoor', 'Cycling']),
  cat('Books', books, ['Fiction', 'Business', 'Children', 'Education']),
  cat('Home & Living', home, ['Furniture', 'Bedding', 'Decor', 'Lighting']),
  cat('Health', health, ['Personal Care', 'Supplements', 'Medical Devices']),
  cat('Mobile', mobile, ['Smartphones', 'Feature Phones', 'Accessories']),
  cat('Laptop', laptop, ['Ultrabooks', 'Gaming', 'Business', 'Accessories']),
  cat('Desktop', desktop, ['All-in-One', 'Towers', 'Monitors']),
  cat('Headphone', headphone, ['Wireless', 'Wired', 'Earbuds']),
  cat('Jewelry', jewelry, ['Rings', 'Necklaces', 'Earrings', 'Bracelets']),
];

/** Departments shown in the navbar "Catalog" mega-menu. */
export const catalogCategories: CategoryItem[] = [
  cat('Automotive', catCar, ['Car Care', 'Electronics & Accessories', 'Exterior Accessories', 'Lights & Lighting Accessories', 'Interior Accessories', 'Motorcycle & Powersports', 'Oils & Fluids', 'Paint & Paint Supplies']),
  cat('Baby Products', catBaby, ['Activity & Entertainment', 'Apparel & Accessories', 'Baby & Toddler', 'Toys Baby', 'Care Baby Stationery', 'Diapering Feeding Gifts', 'Nursery Potty Training', 'Pregnancy & Maternity Safety']),
  cat('Beauty & Personal Care', catBeauty, ['Makeup', 'Skin Care', 'Hair Care', 'Fragrance', 'Foot, Hand & Nail Care', 'Tools & Accessories', 'Shave & Hair Removal', 'Personal Care Oral Care']),
  cat('Health & Household', catHealth, ['Baby & Child Care', 'Health Care', 'Household Supplies', 'Medical Supplies & Equipment', 'Oral Care', 'Personal Care', 'Sexual Wellness', 'Sports Nutrition']),
  cat('Home & Kitchen', catHome, ["Kids' Home Store", 'Kitchen & Dining', 'Bedding', 'Bath', 'Furniture', 'Home Décor', 'Wall Art', 'Lighting & Ceiling Fans']),
  cat('Luggage', catLuggage, ['Carry-Ons', 'Backpacks', 'Garment Bags', 'Travel Totes', 'Luggage Sets', 'Laptop Bags', 'Suitcases', "Kids' Luggage"]),
  cat("Men's Fashion", catMen, ['Shorts', 'Shirts', 'Activewear', 'Hoodies & Sweatshirts', 'Jeans', 'Pants', 'Pajamas & Robes', 'Occupational & Workwear']),
  cat("Women's Fashion", catWomen, ['Clothing', 'Shoes', 'Jewelry', 'Watches', 'Handbags', 'Accessories', 'Lingerie']),
  cat('Pet Supplies', catPet, ['Dogs', 'Cats', 'Fish & Aquatic Pets', 'Birds', 'Horses', 'Reptiles & Amphibians', 'Small Animals']),
];

/** Looks a category up by slug across both the storefront and catalog-menu lists. */
export const findCategory = (slug: string) =>
  categories.find((c) => c.slug === slug) ?? catalogCategories.find((c) => c.slug === slug);

export interface MockProduct {
  id: number;
  name: string;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  image: string;
  category: string; // category slug
}

const images = [rev1, rev2, rev3, rev4];
const names = [
  'Contemporary Accent Table Nightstand - Off-White 2 Piece Set',
  'Flower Moon Spray Perfume 100ml',
  'TEVISE T845 Casual Men Wrist Watch, Full Steel Band',
  'Mens Jacquard Pullover Hoodie - Navy',
  'Wireless Noise Cancelling Headphones',
  'Smartphone 128GB Dual SIM - Graphite',
  'Ultrabook Laptop 14" 16GB RAM 512GB SSD',
  'Stainless Steel Cookware Set (8 Pieces)',
  'Training Football Size 5',
  'Gold Plated Hoop Earrings',
  'Ladies Floral Summer Dress',
  'Vitamin C Daily Supplements (60 caps)',
];

export const products: MockProduct[] = names.map((name, i) => {
  const price = [54438, 38544, 37407, 24434, 12999, 45999, 89999, 15499, 2499, 3999, 4599, 1899][i];
  return {
    id: i + 1,
    name,
    price,
    oldPrice: i % 3 === 0 ? Math.round(price * 1.25) : undefined,
    rating: [4.5, 4, 5, 3.5, 4.5, 4, 5, 4, 3.5, 4.5, 4, 5][i],
    reviews: [128, 54, 210, 32, 98, 301, 76, 44, 19, 63, 27, 88][i],
    image: images[i % images.length],
    category: categories[i % categories.length].slug,
  };
});

export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderLine {
  product: MockProduct;
  quantity: number;
}

export interface MockOrder {
  id: string;
  orderNo: string;
  placedAt: string;
  status: OrderStatus;
  paymentMethod: string;
  shippingMethod: string;
  shippingFee: number;
  discount: number;
  lines: OrderLine[];
  address: { name: string; phone: string; line1: string; city: string; county: string };
  timeline: { label: string; date?: string; done: boolean }[];
}

export const sampleOrder: MockOrder = {
  id: 'm5gr84i9',
  orderNo: 'ODR-0000000001',
  placedAt: 'Mon, 9 Nov 2026, 10:24 AM',
  status: 'shipped',
  paymentMethod: 'M-Pesa (0712 ••• 678)',
  shippingMethod: 'Standard Shipping (3-5 days)',
  shippingFee: 500,
  discount: 2000,
  lines: [
    { product: products[0], quantity: 1 },
    { product: products[1], quantity: 2 },
    { product: products[2], quantity: 1 },
  ],
  address: {
    name: 'John Guantai',
    phone: '+254 712 345 678',
    line1: 'Kenyatta Avenue, Apt 4B',
    city: 'Nairobi',
    county: 'Nairobi County',
  },
  timeline: [
    { label: 'Order placed', date: '9 Nov, 10:24 AM', done: true },
    { label: 'Payment confirmed', date: '9 Nov, 10:25 AM', done: true },
    { label: 'Packed', date: '9 Nov, 4:10 PM', done: true },
    { label: 'Shipped', date: '10 Nov, 8:30 AM', done: true },
    { label: 'Out for delivery', done: false },
    { label: 'Delivered', done: false },
  ],
};

export const orderSubtotal = (o: MockOrder) =>
  o.lines.reduce((sum, l) => sum + l.product.price * l.quantity, 0);

export const orderTotal = (o: MockOrder) => orderSubtotal(o) + o.shippingFee - o.discount;

