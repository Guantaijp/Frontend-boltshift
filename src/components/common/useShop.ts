import { useDispatch, useSelector } from 'react-redux';
import { ShopProduct, addToCart, selectWishlist, toggleWishlist } from '../../store/slices/shop.slice';
import { toast } from './toast';

/** Cart / wishlist actions with toast feedback, shared by every product card. */
export function useShop() {
  const dispatch = useDispatch();
  const wishlist = useSelector(selectWishlist);

  const isWished = (key: string) => wishlist.some((p) => p.key === key);

  const add = (product: ShopProduct, quantity = 1) => {
    dispatch(addToCart({ ...product, quantity }));
    toast({ message: `${product.name} added to cart`, image: product.image, actionLabel: 'View cart', actionTo: '/shopping' });
  };

  const toggleWish = (product: ShopProduct) => {
    const wasWished = isWished(product.key);
    dispatch(toggleWishlist(product));
    toast(
      wasWished
        ? { message: 'Removed from wishlist', image: product.image }
        : { message: `${product.name} saved to wishlist`, image: product.image, actionLabel: 'View', actionTo: '/wishlist' },
    );
  };

  return { add, toggleWish, isWished };
}
