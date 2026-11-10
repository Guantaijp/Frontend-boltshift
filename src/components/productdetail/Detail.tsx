import Footer from "../Footer"
import Navbar from "../Navbar"
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { EmptyState, Skeleton } from '../common/ui'
import { pageTitle } from '../common/StoreBrand'
import { getRequest } from '../../config/axiosConfig'
import CatalogProductView, { type CatalogProduct } from './CatalogProductView'

/** /detail/:id — a catalog product from GET /api/products/:id. */
function Detail() {
  const { id } = useParams();
  // undefined = loading, null = not found (or not active).
  const [catalog, setCatalog] = useState<CatalogProduct | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    setCatalog(undefined);
    document.title = pageTitle('Product');
    getRequest(`products/${id}`)
      .then((p: CatalogProduct) => { if (live) { setCatalog(p); document.title = pageTitle(p.name); } })
      .catch(() => { if (live) setCatalog(null); });
    return () => { live = false; };
  }, [id]);

  return (
    <>
      <Navbar />
      {catalog ? (
        <div className="mx-8 max-w-full pb-12">
          <CatalogProductView product={catalog} />
        </div>
      ) : (
        <div className="mx-8 max-w-full w-full py-8">
          {catalog === undefined ? (
            <div className="flex flex-wrap gap-8" aria-busy="true" aria-label="Loading product">
              <Skeleton className="h-[420px] flex-[1_1_380px] rounded-xl" />
              <div className="flex flex-col gap-4 flex-[1_1_380px]">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            </div>
          ) : (
            <EmptyState title="Product not found" message="This product doesn’t exist or is no longer available." actionLabel="Browse all categories" actionTo="/categories" />
          )}
        </div>
      )}
      <Footer />
    </>
  )
}

export default Detail
