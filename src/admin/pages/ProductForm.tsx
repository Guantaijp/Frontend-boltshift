import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BedDouble, CalendarClock, ImagePlus, Loader2, Package, Plus, Star, Trash2 } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { NotFound } from '../AdminLayout';
import { ProductStatus, ProductType, ksh, shortDate } from '../data';
import { ProductDetail, ProductInput, ProductOption, ServiceSettings, StaySettings, catalogApi, productsResource, toSummary, upsertCachedProduct, useCategories, useProducts } from '../catalog';
import { Card, ChipInput, Field, Modal, PageHeader, Toggle, btn, input, textarea, useToasts } from '../ui';
import { ServiceBookingCard, defaultService, duration, serviceProblem } from './ServiceBooking';
import { StayBookingCard, defaultStay, staySummary, stayProblem } from './StayBooking';
import { AiFillable, ProductAiAssist } from './ProductAiAssist';
import { LoadState } from './Products';
import { sellersApi } from '../sellers';
import { currencySymbol, getStore } from '../../config/store';

interface VariantRow { price: string; stock: string; sku: string }

const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const PLACEMENTS = ['Hot Deals', 'Featured', 'Trending', 'Top Rated', 'Special Offer'];
const str = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));
const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s));
const MAX_IMAGES = 8;
const MAX_IMAGE_MB = 5;

/** /products/new and /products/:id */
export default function ProductForm() {
  const { id } = useParams();
  const productId = id ? Number(id) : null;
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loadError, setLoadError] = useState<{ message: string; notFound: boolean } | null>(null);
  const [loading, setLoading] = useState(productId !== null);
  const [justSaved, setJustSaved] = useState(false);

  const load = () => {
    if (productId === null) return;
    if (!Number.isInteger(productId)) return setLoadError({ message: 'Product not found', notFound: true });
    setLoading(true);
    setLoadError(null);
    catalogApi
      .getProduct(productId)
      .then(setProduct)
      .catch((e) => setLoadError({ message: apiErrorMessage(e), notFound: (e as { response?: { status?: number } }).response?.status === 404 }))
      .finally(() => setLoading(false));
  };
  useEffect(load, [productId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError?.notFound) {
    return <NotFound title="Product not found" message="It may have been deleted." backTo="/products" backLabel="Back to products" />;
  }
  if (productId !== null && !product) return <LoadState loading={loading} error={loadError?.message ?? null} onRetry={load} />;
  // Re-mount the editor whenever the loaded product changes (e.g. after a save).
  return (
    <Editor
      key={product ? `${product.id}-${product.updated}` : 'new'}
      existing={product}
      justSaved={justSaved}
      onSaved={(p) => { setProduct(p); setJustSaved(true); }}
    />
  );
}

function Editor({ existing, onSaved, justSaved }: { existing: ProductDetail | null; onSaved: (p: ProductDetail) => void; justSaved: boolean }) {
  const navigate = useNavigate();
  const { can } = useAdmin();
  const readOnly = !can('products', 'edit');
  const { categories } = useCategories();
  const { products } = useProducts(can('products'));
  const { notify, failMessage, toasts } = useToasts();
  const isNew = !existing;
  const [params] = useSearchParams();
  const [type, setType] = useState<ProductType>(existing?.type ?? (params.get('type') === 'service' ? 'service' : params.get('type') === 'stay' ? 'stay' : 'physical'));
  const isService = type === 'service';
  const isStay = type === 'stay';
  /** Services and stays are booked: no stock or shipping. */
  const booked = isService || isStay;
  /** "service" / "stay" / "product", for labels and messages. */
  const noun = isService ? 'service' : isStay ? 'stay' : 'product';
  const Noun = noun[0].toUpperCase() + noun.slice(1);
  const [service, setService] = useState<ServiceSettings>(() => existing?.service ?? defaultService());
  const [stay, setStay] = useState<StaySettings>(() => existing?.stay ?? defaultStay());
  // A save re-mounts the editor with the server's copy; confirm it here.
  useEffect(() => { if (justSaved) notify('Changes saved'); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [uploading, setUploading] = useState(0);
  const [price, setPrice] = useState(str(existing?.price));
  const [salePrice, setSalePrice] = useState(str(existing?.salePrice));
  const [cost, setCost] = useState(str(existing?.cost));
  // New products follow Settings → Taxes & invoices; existing ones keep their own setting.
  const [vat, setVat] = useState(existing?.vatIncluded ?? getStore().tax.pricesIncludeVat);
  const [sku, setSku] = useState(existing?.sku ?? '');
  const [barcode, setBarcode] = useState(existing?.barcode ?? '');
  const [stock, setStock] = useState(str(existing?.stock ?? 0));
  const [lowAt, setLowAt] = useState(str(existing?.lowStockAt ?? 5));
  const [track, setTrack] = useState(existing?.trackQuantity ?? true);
  const [backorder, setBackorder] = useState(existing?.allowBackorder ?? false);
  const [options, setOptions] = useState<ProductOption[]>(existing?.options ?? []);
  const [variants, setVariants] = useState<Record<string, VariantRow>>(
    () => Object.fromEntries((existing?.variants ?? []).map((v) => [v.key, { price: str(v.price), stock: str(v.stock), sku: v.sku }])),
  );
  const [weight, setWeight] = useState(str(existing?.weightKg));
  const [dims, setDims] = useState({ l: str(existing?.dimensionsCm?.l), w: str(existing?.dimensionsCm?.w), h: str(existing?.dimensionsCm?.h) });
  const [seoTitle, setSeoTitle] = useState(existing?.seoTitle ?? '');
  const [seoDesc, setSeoDesc] = useState(existing?.seoDescription ?? '');
  const [handle, setHandle] = useState(existing?.slug ?? '');
  const [handleTouched, setHandleTouched] = useState(!isNew);
  const [status, setStatus] = useState<ProductStatus>(existing?.status ?? 'draft');
  const [categoryId, setCategoryId] = useState(str(existing?.categoryId));
  const [subcategory, setSubcategory] = useState(existing?.subcategory ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [sellerId, setSellerId] = useState(str(existing?.sellerId));
  const [sellers, setSellers] = useState<{ id: number; store: string; status: string }[]>([]);
  useEffect(() => { sellersApi.options().then(setSellers).catch(() => {}); }, []);
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [placements, setPlacements] = useState<string[]>(existing?.placements ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => { if (!handleTouched) setHandle(slug(name)); }, [name, handleTouched]);

  const category = categories.find((c) => String(c.id) === categoryId);
  const subcats = category?.subcategories ?? [];
  const brands = useMemo(() => [...new Set(products.map((p) => p.brand).filter(Boolean))].sort(), [products]);

  // Variant combinations from options
  const combos = useMemo(() => {
    const valid = options.filter((o) => o.name.trim() && o.values.length);
    if (!valid.length) return [];
    return valid.reduce<string[][]>((acc, o) => acc.flatMap((a) => o.values.map((v) => [...a, v])), [[]]).map((c) => c.join(' / '));
  }, [options]);
  const variant = (k: string): VariantRow => variants[k] ?? { price: salePrice || price, stock: '0', sku: sku ? `${sku}-${slug(k).toUpperCase()}` : '' };
  const setVariant = (k: string, patch: Partial<VariantRow>) => setVariants((v) => ({ ...v, [k]: { ...variant(k), ...patch } }));
  const variantStock = combos.reduce((s, k) => s + (parseInt(variant(k).stock, 10) || 0), 0);

  const sell = Number(salePrice || price) || 0;
  const margin = sell && Number(cost) ? Math.round(((sell - Number(cost)) / sell) * 100) : null;

  /** Everything the API stores, from the current form state. */
  const payload = (): ProductInput => {
    const d = { l: numOrNull(dims.l), w: numOrNull(dims.w), h: numOrNull(dims.h) };
    return {
      name: name.trim(),
      type,
      service: isService ? service : null,
      stay: isStay ? stay : null,
      description,
      images,
      price: Number(price),
      salePrice: numOrNull(salePrice) || null,
      cost: numOrNull(cost),
      vatIncluded: vat,
      sku: sku.trim(),
      barcode: barcode.trim(),
      // Services and stays are booked: no stock or shipping.
      stock: booked ? 0 : Math.max(0, parseInt(stock, 10) || 0),
      lowStockAt: Math.max(0, parseInt(lowAt, 10) || 0),
      trackQuantity: booked ? false : track,
      allowBackorder: booked ? false : backorder,
      options: options.filter((o) => o.name.trim() && o.values.length),
      variants: combos.map((k) => {
        const v = variant(k);
        return { key: k, price: Number(v.price) || 0, stock: booked ? 0 : Math.max(0, parseInt(v.stock, 10) || 0), sku: v.sku.trim() };
      }),
      weightKg: booked ? null : numOrNull(weight),
      dimensionsCm: booked || (d.l === null && d.w === null && d.h === null) ? null : d,
      seoTitle: seoTitle.trim(),
      seoDescription: seoDesc.trim(),
      slug: handle,
      status,
      categoryId: categoryId ? Number(categoryId) : null,
      subcategory,
      brand: brand.trim(),
      sellerId: sellerId ? Number(sellerId) : null,
      tags,
      placements,
    };
  };

  // Unsaved-changes tracking: compare with what was loaded.
  const [initial] = useState(() => JSON.stringify(payload()));
  const current = JSON.stringify(payload());
  const dirty = !readOnly && current !== initial;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** Put server validation messages next to the right field. */
  const fieldFor = (msg: string) =>
    isStay && /deposit|stay|nights|guests|check-in|check-out|blocked|booking window/i.test(msg) ? 'stay' : /deposit|opening|hours|booking|blocked|appointment|^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day:/i.test(msg) ? 'service' : /sku/i.test(msg) ? 'sku' : /url handle/i.test(msg) ? 'handle' : /sale price/i.test(msg) ? 'salePrice' : /price/i.test(msg) ? 'price' : /category/i.test(msg) ? 'category' : /name/i.test(msg) ? 'name' : null;

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    if (uploading) return failMessage('Wait for the images to finish uploading.');
    const err: Record<string, string> = {};
    if (!name.trim()) err.name = `${Noun} name is required.`;
    if (!(Number(price) > 0)) err.price = 'Enter a price greater than 0.';
    if (salePrice && Number(salePrice) >= Number(price)) err.salePrice = 'Sale price must be lower than the regular price.';
    if (!categoryId) err.category = 'Choose a category.';
    if (isService) {
      const problem = serviceProblem(service);
      if (problem) err.service = problem;
      else if (service.deposit !== null && service.deposit > (Number(salePrice) || Number(price))) err.service = 'The deposit can’t be more than the price.';
    }
    if (isStay) {
      const problem = stayProblem(stay, Number(salePrice) || Number(price) || 0);
      if (problem) err.stay = problem;
    }
    setErrors(err);
    if (Object.keys(err).length) {
      failMessage('Please fix the highlighted fields');
      document.getElementById(`f-${Object.keys(err)[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const body = payload();
    // Only send stock if it was edited here, so a stock adjustment made meanwhile
    // (e.g. on the Inventory page) isn't overwritten.
    if (existing && body.stock === existing.stock) delete body.stock;

    setSaving(true);
    try {
      const saved = existing ? await catalogApi.updateProduct(existing.id, body) : await catalogApi.createProduct(body);
      upsertCachedProduct(toSummary(saved));
      if (isNew) {
        navigate('/products', { state: { toast: `${saved.type === 'service' ? 'Service' : saved.type === 'stay' ? 'Stay' : 'Product'} “${saved.name}” created` } });
      } else {
        onSaved(saved); // re-mounts the editor with the saved values
      }
    } catch (ex) {
      const msg = apiErrorMessage(ex);
      const field = fieldFor(msg);
      if (field) {
        setErrors({ [field]: msg });
        document.getElementById(`f-${field}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      failMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  const addImages = async (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files).slice(0, MAX_IMAGES - images.length);
    const tooBig = list.filter((f) => f.size > MAX_IMAGE_MB * 1024 * 1024);
    if (tooBig.length) failMessage(`${tooBig.map((f) => f.name).join(', ')}: images must be ${MAX_IMAGE_MB} MB or smaller.`);
    const ok = list.filter((f) => f.size <= MAX_IMAGE_MB * 1024 * 1024);
    setUploading((n) => n + ok.length);
    await Promise.all(
      ok.map((f) =>
        catalogApi
          .uploadImage(f)
          .then((url) => setImages((imgs) => (imgs.length < MAX_IMAGES ? [...imgs, url] : imgs)))
          .catch((ex) => failMessage(`${f.name}: ${apiErrorMessage(ex)}`))
          .finally(() => setUploading((n) => n - 1)),
      ),
    );
  };

  const remove = async () => {
    if (!existing) return;
    try {
      await catalogApi.deleteProducts([existing.id]);
      productsResource.set((l) => l.filter((p) => p.id !== existing.id));
      navigate('/products', { state: { toast: `Product “${existing.name}” deleted` } });
    } catch (ex) {
      setConfirmDelete(false);
      failMessage(apiErrorMessage(ex));
    }
  };

  /** Suggestions the user accepted in "Generate details with AI". */
  const applyAi = (patch: Partial<AiFillable>) => {
    if (patch.categoryId !== undefined) {
      setCategoryId(patch.categoryId === null ? '' : String(patch.categoryId));
      setSubcategory(patch.subcategory ?? '');
      setErrors((e) => ({ ...e, category: '' }));
    }
    if (patch.brand !== undefined) setBrand(patch.brand);
    if (patch.options) setOptions(patch.options.slice(0, 3));
    if (patch.placements) setPlacements(patch.placements);
    if (patch.weightKg !== undefined) setWeight(str(patch.weightKg));
    if (patch.dimensionsCm !== undefined) setDims({ l: str(patch.dimensionsCm?.l), w: str(patch.dimensionsCm?.w), h: str(patch.dimensionsCm?.h) });
    if (patch.description !== undefined) setDescription(patch.description.slice(0, 5000));
    if (patch.seoTitle !== undefined) setSeoTitle(patch.seoTitle.slice(0, 70));
    if (patch.seoDescription !== undefined) setSeoDesc(patch.seoDescription.slice(0, 160));
    if (patch.tags) setTags(patch.tags);
    if (patch.instructions !== undefined || patch.durationMin !== undefined)
      setService((sv) => ({ ...sv, ...(patch.instructions !== undefined ? { instructions: patch.instructions } : {}), ...(patch.durationMin ? { durationMin: patch.durationMin } : {}) }));
    notify(`AI suggestions applied — review them, then ${isNew ? 'create' : 'save'}.`);
  };

  // What the SKU will be if left empty (the server assigns it on save).
  const [skuHint, setSkuHint] = useState('');
  useEffect(() => {
    if (readOnly) return;
    let live = true;
    catalogApi.skuSuggestion(categoryId ? Number(categoryId) : null, type).then((r) => { if (live) setSkuHint(r.sku); }).catch(() => {});
    return () => { live = false; };
  }, [categoryId, type, readOnly]);

  const skuField = (
    <div id="f-sku">
      <Field
        label={isService ? 'Service code (SKU)' : isStay ? 'Listing code (SKU)' : 'SKU'}
        error={errors.sku}
        hint={sku ? 'Shows on invoices, orders and reports' : skuHint ? `Leave empty to use ${skuHint}` : 'Leave empty to create one automatically'}
      >
        <div className="flex gap-2">
          <input className={input + ' font-mono'} value={sku} onChange={(e) => setSku(e.target.value.toUpperCase().replace(/\s+/g, '-'))} placeholder={skuHint || 'Automatic'} maxLength={64} />
          {!sku && skuHint && !readOnly && <button type="button" className={btn.secondary + ' h-10 shrink-0'} onClick={() => setSku(skuHint)}>Use</button>}
        </div>
      </Field>
    </div>
  );

  const togglePlacement = (p: string) => setPlacements((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));

  return (
    <form onSubmit={save} className="pb-24">
      <PageHeader
        back={<Link to="/products" className="inline-flex items-center gap-2 text-sm font-semibold text-[#475467] hover:text-[#101828]"><ArrowLeft size={16} /> Back to products</Link>}
        title={isNew ? `Add ${noun}` : existing.name}
        description={isNew
          ? (isService ? 'Create a bookable service — clients pick a date and time.' : isStay ? 'List a place to stay — guests pick their dates and book by the night.' : 'Create a new product listing.')
          : `${existing.sku}${isService ? ` · ${duration(service.durationMin)} service` : isStay ? ` · ${staySummary(stay)}` : ''} · last updated ${shortDate(existing.updated)}`}
      />

      {readOnly && <div className="mb-6 rounded-lg border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-sm text-[#B54708]">You have view-only access to products.</div>}

      <fieldset disabled={readOnly || saving} className="grid grid-cols-1 gap-6 wide:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <Card title="Basic information">
            <div className="flex flex-col gap-5">
              <div role="radiogroup" aria-label="Listing type" className="grid grid-cols-1 tab:grid-cols-3 gap-3">
                {([
                  ['physical', Package, 'Physical product', 'Shipped or picked up. Has stock.'],
                  ['service', CalendarClock, 'Service', 'Booked by appointment: doctors, barbers, salons, tutors, mechanics…'],
                  ['stay', BedDouble, 'Stay', 'Booked by the night: BnBs, apartments, cottages, guest rooms…'],
                ] as const).map(([value, Icon, label, hint]) => {
                  const on = type === value;
                  return (
                    <button key={value} type="button" role="radio" aria-checked={on} onClick={() => setType(value)}
                      className={`flex items-start gap-3 rounded-lg border p-3 text-left transition ${on ? 'border-brand-600 ring-2 ring-brand-100 bg-brand-50/40' : 'border-[#EAECF0] hover:border-[#D0D5DD]'}`}>
                      <Icon size={20} className={on ? 'text-brand-700 mt-0.5' : 'text-[#667085] mt-0.5'} />
                      <span>
                        <span className="block text-sm font-medium text-[#101828]">{label}</span>
                        <span className="block text-xs text-[#667085]">{hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div id="f-name"><Field label={`${Noun} name`} required error={errors.name}>
                <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={isService ? 'e.g. Haircut & beard trim, Dental check-up, 1-hour maths tutoring' : isStay ? 'e.g. Cosy 1-bedroom apartment in Kilimani, Diani beach cottage' : 'e.g. iPhone 13 Pro 256GB Graphite'} maxLength={140} />
              </Field></div>
              {!readOnly && (
                <ProductAiAssist
                  canOpenSettings={can('settings')}
                  input={() => ({
                    name: name.trim(),
                    type,
                    categoryId: categoryId ? Number(categoryId) : null,
                    subcategory,
                    brand: brand.trim(),
                    price: Number(salePrice) || Number(price) || null,
                    onSale: !!salePrice && Number(salePrice) < Number(price),
                    description,
                  })}
                  current={{
                    categoryId: categoryId ? Number(categoryId) : null,
                    subcategory,
                    brand,
                    description,
                    options,
                    tags,
                    seoTitle,
                    seoDescription: seoDesc,
                    weightKg: numOrNull(weight),
                    dimensionsCm: dims.l || dims.w || dims.h ? { l: numOrNull(dims.l), w: numOrNull(dims.w), h: numOrNull(dims.h) } : null,
                    placements,
                    ...(isService ? { instructions: service.instructions, durationMin: service.durationMin } : {}),
                  }}
                  onApply={applyAi}
                />
              )}
              <Field label="Description" hint={`${description.length}/5000 characters`}>
                <textarea rows={6} className={textarea + ' resize-y'} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={5000} placeholder={isService ? 'What’s included, who it’s for, how to prepare…' : isStay ? 'The space, the neighbourhood, what’s nearby, who it suits…' : 'Describe features, materials, what’s in the box, warranty…'} />
              </Field>
            </div>
          </Card>

          <Card title="Media" description={`Up to ${MAX_IMAGES} images (PNG, JPG, WebP, GIF or SVG, max ${MAX_IMAGE_MB} MB each). The first image is the main photo. Use square images, at least 1000×1000px.`}>
            <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(120px,1fr))]">
              {images.map((src, i) => (
                <div key={src + i} className={`group relative aspect-square rounded-lg border bg-[#F9FAFB] overflow-hidden ${i === 0 ? 'border-brand-600 ring-2 ring-brand-100' : 'border-[#EAECF0]'}`}>
                  <img src={src} alt="" className="w-full h-full object-contain p-2" />
                  {i === 0 && <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-brand-700 text-white text-[10px] font-semibold">MAIN</span>}
                  {!readOnly && (
                    <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 p-2 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
                      {i > 0 && <button type="button" onClick={() => setImages((l) => [l[i], ...l.filter((_, j) => j !== i)])} className="p-1.5 rounded bg-white text-[#344054]" aria-label="Make main image"><Star size={14} /></button>}
                      <button type="button" onClick={() => setImages((l) => l.filter((_, j) => j !== i))} className="p-1.5 rounded bg-white text-[#B42318]" aria-label="Remove image"><Trash2 size={14} /></button>
                    </div>
                  )}
                </div>
              ))}
              {Array.from({ length: uploading }, (_, i) => (
                <div key={`up-${i}`} className="aspect-square flex items-center justify-center rounded-lg border border-[#EAECF0] bg-[#F9FAFB]" role="status" aria-label="Uploading image">
                  <Loader2 size={22} className="animate-spin text-brand-700" />
                </div>
              ))}
              {!readOnly && images.length + uploading < MAX_IMAGES && (
                <label className="aspect-square flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#D0D5DD] text-center cursor-pointer hover:border-brand-300 hover:bg-brand-50/40">
                  <ImagePlus size={22} className="text-[#667085]" />
                  <span className="text-xs font-semibold text-brand-700">Add images</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" multiple className="sr-only" onChange={(e) => { void addImages(e.target.files); e.target.value = ''; }} />
                </label>
              )}
            </div>
          </Card>

          <Card title="Pricing">
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
              <div id="f-price"><Field label={isStay ? `Price per night (${currencySymbol()})` : `Price (${currencySymbol()})`} required error={errors.price}><input className={input} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" /></Field></div>
              <div id="f-salePrice"><Field label={`Sale price (${currencySymbol()})`} hint="Leave empty if not on sale" error={errors.salePrice}><input className={input} inputMode="decimal" value={salePrice} onChange={(e) => setSalePrice(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" /></Field></div>
              <Field label={isStay ? `Cost per night (${currencySymbol()})` : `Cost per item (${currencySymbol()})`} hint="Customers won’t see this"><input className={input} inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" /></Field>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-6 text-sm">
              <label className="flex items-center gap-3 text-[#344054]"><Toggle checked={vat} onChange={setVat} label="Price includes VAT" /> Price includes {getStore().tax.vatRate}% VAT</label>
              {margin !== null && (
                <span className="text-[#475467]">Margin <b className={margin < 15 ? 'text-[#B42318]' : 'text-[#067647]'}>{margin}%</b> · Profit <b className="text-[#101828]">{ksh(sell - Number(cost))}</b></span>
              )}
              {salePrice && Number(salePrice) < Number(price) && <span className="text-[#475467]">Shows as <b className="text-accent-700">-{Math.round((1 - Number(salePrice) / Number(price)) * 100)}%</b> in store</span>}
            </div>
          </Card>

          {isStay && <StayBookingCard value={stay} onChange={setStay} readOnly={readOnly} error={errors.stay} price={Number(salePrice) || Number(price) || 0} />}

          {isService && <ServiceBookingCard value={service} onChange={setService} readOnly={readOnly} error={errors.service} price={Number(salePrice) || Number(price) || 0} />}

          {booked ? (
            <Card title="Identification">
              <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">{skuField}</div>
            </Card>
          ) : (
          <Card title="Inventory" description="How many you have, and how this product is identified.">
            <div className="flex flex-col gap-5">
              <label className="flex items-start gap-3">
                <span className="mt-0.5"><Toggle checked={track} onChange={setTrack} label="Track stock" /></span>
                <span>
                  <span className="block text-sm font-medium text-[#344054]">Track stock</span>
                  <span className="block text-xs text-[#667085]">{track ? 'We count units as they sell and warn you when it runs low.' : 'Stock isn’t counted — always shown as available. Good for made-to-order or digital items.'}</span>
                </span>
              </label>

              {track && (
                <>
                  <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
                    {combos.length > 0 ? (
                      <div className="rounded-lg bg-[#F9FAFB] px-3 py-2.5 text-sm text-[#475467]">
                        <b className="text-[#101828] tabular-nums">{variantStock}</b> in stock across {combos.length} variants — set each one in <b>Variants</b> below.
                      </div>
                    ) : (
                      <Field label="Quantity in stock" hint={!isNew ? 'Changes are recorded in the stock history' : 'How many you have right now'}>
                        <input className={input} type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
                      </Field>
                    )}
                    <Field label="Warn me at" hint="Low-stock alert at or below this many"><input className={input} type="number" min={0} value={lowAt} onChange={(e) => setLowAt(e.target.value)} /></Field>
                  </div>
                  <label className="flex items-center gap-3 text-sm text-[#344054]"><Toggle checked={backorder} onChange={setBackorder} label="Keep selling when out of stock" /> Keep selling when out of stock (pre-orders)</label>
                </>
              )}

              <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(180px,1fr))] border-t border-[#EAECF0] pt-5">
                {skuField}
                <Field label="Barcode (optional)" hint="EAN/UPC from the packaging"><input className={input} inputMode="numeric" value={barcode} onChange={(e) => setBarcode(e.target.value)} maxLength={64} /></Field>
              </div>
            </div>
          </Card>
          )}

          <Card
            title="Variants"
            description={isService ? 'Add options like session length or hair length. Each combination gets its own price.' : isStay ? 'Add options like room type. Each one gets its own nightly price.' : 'Add options like color, size or storage. Each combination becomes a variant with its own price and stock.'}
            actions={!readOnly && options.length < 3 && <button type="button" className={btn.secondary + ' h-9'} onClick={() => setOptions((o) => [...o, { name: '', values: [] }])}><Plus size={16} /> Add option</button>}
          >
            {options.length === 0 ? (
              <p className="text-sm text-[#667085]">This {noun} has no variants.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {options.map((o, i) => (
                  <div key={i} className="grid grid-cols-1 gap-3 tab:grid-cols-[200px_minmax(0,1fr)_auto] items-end rounded-lg border border-[#EAECF0] p-3">
                    <Field label="Option name">
                      <input className={input} value={o.name} onChange={(e) => setOptions((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder={isService ? 'e.g. Session' : isStay ? 'e.g. Room' : 'e.g. Color'} list="option-names" maxLength={40} />
                    </Field>
                    <Field label="Values" hint="Press Enter after each value">
                      <ChipInput values={o.values} onChange={(v) => setOptions((l) => l.map((x, j) => (j === i ? { ...x, values: v } : x)))} placeholder={isService ? 'e.g. 30 min, 60 min' : isStay ? 'e.g. Standard, Deluxe' : 'e.g. Black, Blue'} />
                    </Field>
                    {!readOnly && <button type="button" className={btn.icon} onClick={() => setOptions((l) => l.filter((_, j) => j !== i))} aria-label="Remove option"><Trash2 size={18} /></button>}
                  </div>
                ))}
                <datalist id="option-names">{(isService ? ['Session', 'Length', 'Level', 'Package'] : isStay ? ['Room', 'Unit', 'Package'] : ['Color', 'Size', 'Storage', 'Material']).map((n) => <option key={n} value={n} />)}</datalist>
                {combos.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-[#EAECF0]">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F9FAFB] text-left text-xs text-[#475467]"><tr><th className="px-3 py-2">Variant</th><th className="px-3 py-2">{isStay ? 'Price / night' : 'Price'} ({currencySymbol()})</th>{!booked && <th className="px-3 py-2">Stock</th>}<th className="px-3 py-2">SKU</th></tr></thead>
                      <tbody className="divide-y divide-[#EAECF0]">
                        {combos.map((k) => {
                          const v = variant(k);
                          return (
                            <tr key={k}>
                              <td className="px-3 py-2 font-medium text-[#101828] whitespace-nowrap">{k}</td>
                              <td className="px-3 py-2"><input className={input + ' h-9 w-28'} inputMode="decimal" value={v.price} onChange={(e) => setVariant(k, { price: e.target.value.replace(/[^\d.]/g, '') })} aria-label={`${k} price`} /></td>
                              {!booked && <td className="px-3 py-2"><input className={input + ' h-9 w-20'} type="number" min={0} value={v.stock} onChange={(e) => setVariant(k, { stock: e.target.value })} aria-label={`${k} stock`} /></td>}
                              <td className="px-3 py-2"><input className={input + ' h-9 w-44'} value={v.sku} onChange={(e) => setVariant(k, { sku: e.target.value.toUpperCase() })} aria-label={`${k} SKU`} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </Card>

          {!booked && <Card title="Shipping" description="Used to calculate delivery fees.">
            <div className="grid gap-5 grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
              <Field label="Weight (kg)"><input className={input} inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^\d.]/g, ''))} /></Field>
              <Field label="Length (cm)"><input className={input} inputMode="decimal" value={dims.l} onChange={(e) => setDims({ ...dims, l: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
              <Field label="Width (cm)"><input className={input} inputMode="decimal" value={dims.w} onChange={(e) => setDims({ ...dims, w: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
              <Field label="Height (cm)"><input className={input} inputMode="decimal" value={dims.h} onChange={(e) => setDims({ ...dims, h: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
            </div>
          </Card>}

          <Card title="Search engine listing" description="How this product appears in Google results.">
            <div className="rounded-lg bg-[#F9FAFB] p-4 mb-5">
              <p className="text-xs text-[#067647]">tallyshop.co.ke › {isService ? 'services' : isStay ? 'stays' : 'products'} › {handle || 'product-url'}</p>
              <p className="text-lg text-[#1A0DAB] truncate">{seoTitle || name || 'Product title'}</p>
              <p className="text-sm text-[#475467] line-clamp-2">{seoDesc || description || 'Product description will appear here.'}</p>
            </div>
            <div className="flex flex-col gap-5">
              <Field label="Page title" hint={`${(seoTitle || name).length}/70`}><input className={input} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder={name} maxLength={70} /></Field>
              <Field label="Meta description" hint={`${seoDesc.length}/160`}><textarea rows={2} className={textarea} value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} maxLength={160} /></Field>
              <div id="f-handle"><Field label="URL handle" error={errors.handle}><input className={input} value={handle} onChange={(e) => { setHandleTouched(true); setHandle(slug(e.target.value)); }} maxLength={150} /></Field></div>
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-6 wide:sticky wide:top-24">
          <Card title="Status">
            <select className={input} value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)} aria-label="Status">
              <option value="active">Active — visible in store</option>
              <option value="draft">Draft — hidden</option>
              <option value="archived">Archived — no longer sold</option>
            </select>
            <p className="mt-2 text-xs text-[#667085]">{status === 'active' ? (isService ? 'Clients can find and book this service.' : isStay ? 'Guests can find this place and book their dates.' : 'Customers can find and buy this product.') : status === 'draft' ? 'Only staff can see this product.' : 'Hidden from the store; kept for records.'}</p>
          </Card>

          <Card title="Organization">
            <div className="flex flex-col gap-4">
              <div id="f-category"><Field label="Category" required error={errors.category}>
                <select className={input} value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setSubcategory(''); }}>
                  <option value="">Select category</option>
                  {categories.filter((c) => c.visible || String(c.id) === categoryId).map((c) => <option key={c.id} value={c.id}>{c.name}{!c.visible ? ' (hidden)' : ''}</option>)}
                </select>
              </Field></div>
              <Field label="Subcategory">
                <select className={input} value={subcategory} onChange={(e) => setSubcategory(e.target.value)} disabled={!subcats.length && !subcategory}>
                  <option value="">None</option>
                  {subcategory && !subcats.includes(subcategory) && <option value={subcategory}>{subcategory} (removed)</option>}
                  {subcats.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Brand"><input className={input} value={brand} onChange={(e) => setBrand(e.target.value)} list="brands" maxLength={60} /></Field>
              <datalist id="brands">{brands.map((b) => <option key={b} value={b} />)}</datalist>
              <Field label={isService ? 'Provided by' : isStay ? 'Hosted by' : 'Sold by'} hint={isService ? 'Marketplace seller who delivers this service' : isStay ? 'Marketplace seller (host) who owns this place' : 'Marketplace seller who ships this product'}>
                <select className={input} value={sellerId} onChange={(e) => setSellerId(e.target.value)}>
                  <option value="">{getStore().storeName || 'The store'} (own stock)</option>
                  {sellerId && !sellers.some((x) => String(x.id) === sellerId) && <option value={sellerId}>Seller #{sellerId}</option>}
                  {sellers.map((x) => <option key={x.id} value={x.id}>{x.store}{x.status === 'suspended' ? ' (suspended)' : ''}</option>)}
                </select>
              </Field>
              <Field label="Tags" hint="Help customers find this in search"><ChipInput values={tags} onChange={setTags} placeholder="Add tag" /></Field>
            </div>
          </Card>

          <Card title="Storefront placement" description="Show this product in homepage sections.">
            <div className="flex flex-col gap-3">
              {PLACEMENTS.map((p) => (
                <label key={p} className="flex items-center gap-3 text-sm text-[#344054]">
                  <input type="checkbox" className="w-4 h-4 accent-brand-700" checked={placements.includes(p)} onChange={() => togglePlacement(p)} /> {p}
                </label>
              ))}
            </div>
          </Card>

          {!isNew && !readOnly && (
            <button type="button" className="inline-flex items-center justify-center gap-2 h-10 rounded-lg border border-[#FDA29B] text-sm font-semibold text-[#B42318] hover:bg-[#FEF3F2]" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Delete product
            </button>
          )}
        </div>
      </fieldset>

      {/* Sticky save bar */}
      {!readOnly && (
        <div className="fixed bottom-0 right-0 left-0 desk:left-[272px] z-30 border-t border-[#EAECF0] bg-white/95 backdrop-blur">
          <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3 px-4 tab:px-8 py-3">
            <p className="text-sm text-[#475467]">
              {uploading ? 'Uploading images…' : dirty ? <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-accent-500" /> Unsaved changes</span> : isNew ? '' : 'All changes saved'}
            </p>
            <div className="flex gap-3">
              <Link to="/products" className={btn.secondary}>Cancel</Link>
              <button type="submit" className={btn.primary} disabled={saving || uploading > 0 || (!isNew && !dirty)}>
                {saving ? 'Saving…' : isNew ? `Create ${noun}` : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this product?"
        description="It will be removed from your store immediately. Its stock history is kept. This can’t be undone."
        footer={<><button type="button" className={btn.secondary} onClick={() => setConfirmDelete(false)}>Cancel</button><button type="button" className={btn.danger} onClick={remove}>Delete</button></>}
      >
        <p className="text-sm text-[#475467]">{name}</p>
      </Modal>
      {toasts}
    </form>
  );
}
