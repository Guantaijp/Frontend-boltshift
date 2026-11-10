import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import truck from '../../assets/Delivery truck.svg';
import emptyCart from '../../assets/shopping.svg';
import Footer from '../Footer';
import Navbar from '../Navbar';
import { ShopEmptyState } from '../common/ShopPage';
import { selectCart } from '../../store/slices/shop.slice';
import CheckInput from './CheckInput';

function CheckOut() {
    const cart = useSelector(selectCart);
    return (
        <>
            <Navbar />
            <div className="mx-4">
                <div className="flex flex-col justify-center items-start gap-2.5 p-4">
                    <Link to="/shopping" className="flex justify-start items-center gap-2 text-sm font-medium text-[#475467] hover:text-brand-800">
                        <svg width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden className="w-5 h-5">
                            <path d="M16.6663 10H3.33301M3.33301 10L8.33301 15M3.33301 10L8.33301 5" stroke="#1E3A8A" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Shopping Cart
                    </Link>
                </div>
                <div className="flex justify-between items-center h-[72px] p-4 bg-white">
                    <div className="flex justify-start items-start gap-1">
                        <img src={truck} alt="" />
                        <h1 className="text-2xl font-semibold text-center text-black">Checkout</h1>
                    </div>
                </div>
                {cart.length ? <CheckInput /> : (
                    <ShopEmptyState
                        image={emptyCart}
                        title="Nothing to check out yet"
                        message="Your cart is empty. Add something you love, then come back here to order."
                        secondary={{ label: 'View Wishlist', to: '/wishlist' }}
                    />
                )}
            </div>
            <Footer />
        </>
    )
}

export default CheckOut
