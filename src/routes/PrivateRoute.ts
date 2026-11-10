import React, { ReactNode, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

interface PrivateRouteProps {
    children: ReactNode;
}

/** Shopper-only pages. Waits for the startup session check before deciding. */
const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const token = useSelector((state: RootState) => state.auth.jwt);
    const initialized = useSelector((state: RootState) => state.auth.initialized);

    useEffect(() => {
        if (initialized && !token) {
            navigate('/login', { replace: true, state: { from: location.pathname + location.search } });
        }
    }, [initialized, token, navigate, location]);

    return initialized && token ? children : null;
};

export default PrivateRoute;
