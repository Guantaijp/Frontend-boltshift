import './App.css'
import Hero from './components/homepage/Hero'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Detail from './components/productdetail/Detail';
import NotFound from './NotFound';
import { Toaster } from './components/common/toast';
import ShopAssistant from './components/assistant/ShopAssistant';
import MainCatalog from './components/mainCatalog/MainCatalog';
import Shopping from './components/shoppingCart/Shopping';
import WishList from './components/wishlist/WishList';
import CheckOut from './components/checkout/CheckOut';
import BookService from './components/booking/BookService';
import BookStay from './components/booking/BookStay';
import Signup from './components/sIgnup/Signup';
import Login from './components/sIgnup/Login';
import Payment from './components/Profile/Payment.tsx'
import  Voucher  from './components/Profile/Voucher.tsx'
import Orders from './components/Profile/Orders.tsx'
import AccountDetails from './components/Profile/AccountDetails.tsx'
import PrivateRoute from "./routes/PrivateRoute.ts";
import { fetchNotifications, syncNotifications } from './store/slices/notifications.slice';
import {useEffect} from "react";
import { useStore } from './config/store';
import { StoreLogo } from './components/common/StoreLogo';
import {useDispatch, useSelector} from "react-redux";
import {getUserProfileAsyc, restoreSession} from "./store/reducers/auth.reducer.ts";
import type { AppDispatch, RootState } from "./store";
import { ForgotPassword, ResetPassword, SocialAuthComplete, VerifyOtp } from './components/auth/AuthScreens';
import { AllCategories, CategoryListing, SearchResults } from './components/browse/BrowseScreens';
import { OrderSuccess, PaymentFailed, PaymentPending } from './components/checkout/PostCheckout';
import { AccountSettings, Addresses, NotificationsPage } from './components/Profile/AccountScreens';
import { OrderDetails } from './components/Profile/OrderScreens';
import { ReturnRequest } from './components/Profile/ReturnScreens';
import { ContentPageRoute, HelpPage } from './components/info/InfoPages';
function App() {

    const dispatch = useDispatch<AppDispatch>();
    // Signed-in shopper's profile; set at sign-in / session restore and refreshed by getProfileData.
    const profileData = useSelector((state: RootState) => state.auth.user);
    const token = useSelector((state: RootState) => state.auth.jwt);
    const storeInfo = useStore();

    // Restore the session from the refresh cookie once, on load.
    useEffect(() => {
        dispatch(restoreSession());
    }, [dispatch]);

    // Notifications: load once signed in, then check for new ones every minute and when
    // the tab comes back into view.
    useEffect(() => {
        if (!token) return;
        dispatch(fetchNotifications());
        const sync = () => { if (document.visibilityState === 'visible') dispatch(syncNotifications()); };
        const timer = window.setInterval(sync, 60_000);
        document.addEventListener('visibilitychange', sync);
        window.addEventListener('focus', sync);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', sync);
            window.removeEventListener('focus', sync);
        };
    }, [dispatch, Boolean(token)]); // eslint-disable-line react-hooks/exhaustive-deps

    const getProfileData = async () => {
        if (!token) return;
        try {
            await dispatch(getUserProfileAsyc());
        } catch (error) {
            console.log(error);
        }
    };

    // Settings → Store → Maintenance mode: shoppers see this instead of the shop.
    if (storeInfo.maintenance) {
        return (
            <main className="font-inter min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-white">
                <StoreLogo className="w-16 h-16" />
                <h1 className="text-2xl font-bold text-brand-700">{storeInfo.storeName} is temporarily closed</h1>
                <p className="max-w-md text-base text-[#475467]">{storeInfo.maintenanceMessage || 'We’re doing some maintenance. Please check back soon.'}</p>
                {(storeInfo.supportEmail || storeInfo.supportPhone) && (
                    <p className="text-sm text-[#667085]">Need help? {[storeInfo.supportEmail, storeInfo.supportPhone].filter(Boolean).join(' · ')}</p>
                )}
            </main>
        );
    }

    return (
        <>             
           {/* The site column; its width is set in Admin → Content → Theme → Layout. */}
           <div className="App font-inter site-wrap">
            <Router>

                    <Routes>
                        <Route path="/signup" element={<Signup />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/" element={[ <Hero />]} />
                        <Route path="/detail/:id" element={[<Detail />]} />
                        <Route path="/catalog" element={[<MainCatalog />,]} />
                        <Route path="/shopping" element={[<Shopping />,]} />
                        <Route path="/wishlist" element={[<WishList />,]} />
                        <Route path="/checkout" element={[<CheckOut />,]} />
                        <Route path="/book/:id" element={<BookService />} />
                        <Route path="/stay/:id" element={<BookStay />} />
                        <Route path="/account/profile" element={<PrivateRoute><AccountDetails profileData={profileData} getProfileData={getProfileData} /></PrivateRoute>}/>
                        <Route path="/account/orders" element={<PrivateRoute><Orders /></PrivateRoute>}/>
                        <Route path="/account/payment" element={<PrivateRoute><Payment /></PrivateRoute>}/>
                        <Route path="/account/voucher" element={<PrivateRoute><Voucher /></PrivateRoute>}/>
                        {/* Auth */}
                        <Route path="/auth/social" element={<SocialAuthComplete />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />
                        <Route path="/reset-password" element={<ResetPassword />} />
                        <Route path="/verify" element={<VerifyOtp />} />
                        {/* Browse */}
                        <Route path="/categories" element={<AllCategories />} />
                        <Route path="/category/:slug" element={<CategoryListing />} />
                        <Route path="/search" element={<SearchResults />} />
                        {/* After checkout */}
                        <Route path="/checkout/payment" element={<PaymentPending />} />
                        <Route path="/checkout/failed" element={<PaymentFailed />} />
                        <Route path="/order/success" element={<OrderSuccess />} />
                        {/* Account */}
                        <Route path="/account/orders/:id" element={<PrivateRoute><OrderDetails /></PrivateRoute>} />
                        <Route path="/account/orders/:id/return" element={<PrivateRoute><ReturnRequest /></PrivateRoute>} />
                        <Route path="/account/addresses" element={<PrivateRoute><Addresses /></PrivateRoute>} />
                        <Route path="/account/settings" element={<PrivateRoute><AccountSettings /></PrivateRoute>} />
                        <Route path="/account/notifications" element={<PrivateRoute><NotificationsPage /></PrivateRoute>} />
                        {/* Info: FAQs, and every page from Admin → Content (/about, /terms, /privacy, …) */}
                        <Route path="/help" element={<HelpPage />} />
                        <Route path="/:slug" element={<ContentPageRoute />} />
                        <Route path="*" element={[<NotFound />,]} />
                    </Routes>
                    <Toaster />
                    <ShopAssistant />
                  </Router> 
                </div>
        </>
    )
}

export default App
