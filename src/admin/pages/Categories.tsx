import { FormEvent, KeyboardEvent, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiErrorMessage } from '../../config/apiClient';
import { useAdmin } from '../auth';
import { AdminCategory, catalogApi, categoriesResource, productsResource, useCategories } from '../catalog';
import { Card, Drawer, EmptyRows, Field, Modal, PageHeader, SearchInput, Table, Toggle, btn, input, td, textarea, th, useToasts } from '../ui';
import { LoadState } from './Products';

const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const UNCATEGORISED = 'Uncategorised';

interface Draft {
  id?: number;
  name: string;
  slug: string;
  icon: string;
  description: string;
  subcategories: string[];
  visible: boolean;
  featured: boolean;
}

const blank: Draft = { name: '', slug: '', icon: '', subcategories: [], visible: true, featured: false, description: '' };

/** Products show their category name; refresh them after a rename / delete if they're loaded. */
const refreshProductsIfLoaded = () => { if (productsResource.get().data) void productsResource.reload(); };

export default function Categories() {
  const { can } = useAdmin();
  const editable = can('categories', 'edit');
  const { categories: list, uncategorised, loading, error, reload, set } = useCategories();
  const { notify, failMessage, toasts } = useToasts();
  const fail = (e: unknown) => failMessage(apiErrorMessage(e));

  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [subText, setSubText] = useState('');
  const [subError, setSubError] = useState('');
  const [tried, setTried] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [iconUploading, setIconUploading] = useState(false);
  const [toDelete, setToDelete] = useState<AdminCategory | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const rows = list.filter((c) => !q || `${c.name} ${c.slug} ${c.subcategories.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const onHomepage = list.filter((c) => c.visible && c.featured).length;
  const hidden = list.filter((c) => !c.visible).length;

  const replace = (c: AdminCategory) =>
    set((d) => ({ ...d, categories: d.categories.map((x) => (x.id === c.id ? c : x)) }));

  const patch = async (c: AdminCategory, body: Partial<Pick<AdminCategory, 'visible' | 'featured'>>, message: string) => {
    setBusyId(c.id);
    try {
      replace(await catalogApi.updateCategory(c.id, body));
      notify(message);
    } catch (e) {
      fail(e);
    } finally {
      setBusyId(null);
    }
  };

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    // Show the new order straight away; the server confirms it.
    set((d) => ({ ...d, categories: next }));
    try {
      const saved = await catalogApi.reorderCategories(next.map((c) => c.id));
      categoriesResource.set(() => saved);
    } catch (e) {
      fail(e);
      void reload();
    }
  };

  const openEdit = (c?: AdminCategory) => {
    setTried(false);
    setSaveError('');
    setSubText('');
    setSubError('');
    setSlugTouched(!!c);
    setDraft(c ? { id: c.id, name: c.name, slug: c.slug, icon: c.icon, description: c.description, subcategories: [...c.subcategories], visible: c.visible, featured: c.featured } : { ...blank });
  };

  // ---- validation (the server checks again) ----
  const errors: Record<string, string> = {};
  if (draft) {
    const name = draft.name.trim();
    if (!name) errors.name = 'Category name is required.';
    else if (name.toLowerCase() === UNCATEGORISED.toLowerCase()) errors.name = '“Uncategorised” is reserved.';
    else if (list.some((c) => c.id !== draft.id && c.name.trim().toLowerCase() === name.toLowerCase())) errors.name = 'A category with this name already exists.';
    if (!draft.slug) errors.slug = 'Enter a URL using letters or numbers.';
    else if (list.some((c) => c.id !== draft.id && c.slug === draft.slug)) errors.slug = 'Another category already uses this URL.';
  }
  const showErr = (k: string) => (tried || (k === 'slug' && slugTouched) ? errors[k] : undefined);

  const addSub = () => {
    const v = subText.trim();
    if (!v || !draft) return;
    if (draft.subcategories.some((s) => s.toLowerCase() === v.toLowerCase())) {
      setSubError(`“${v}” is already in the list.`);
      return;
    }
    setDraft({ ...draft, subcategories: [...draft.subcategories, v] });
    setSubText('');
    setSubError('');
  };
  const onSubKey = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); addSub(); } };
  const moveSub = (i: number, dir: -1 | 1) => {
    if (!draft) return;
    const j = i + dir;
    if (j < 0 || j >= draft.subcategories.length) return;
    const next = [...draft.subcategories];
    [next[i], next[j]] = [next[j], next[i]];
    setDraft({ ...draft, subcategories: next });
  };

  const uploadIcon = async (file?: File) => {
    if (!file || !draft) return;
    if (!file.type.startsWith('image/')) return failMessage('Please choose an SVG or PNG image');
    if (file.size > 5 * 1024 * 1024) return failMessage('Icons must be 5 MB or smaller');
    setIconUploading(true);
    try {
      const url = await catalogApi.uploadImage(file);
      setDraft((d) => (d ? { ...d, icon: url } : d));
    } catch (e) {
      fail(e);
    } finally {
      setIconUploading(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    setSaveError('');
    if (!draft || Object.keys(errors).length || iconUploading) return;
    // A subcategory typed but not yet added is almost certainly meant to be kept.
    const pending = subText.trim();
    const subs = pending && !draft.subcategories.some((s) => s.toLowerCase() === pending.toLowerCase()) ? [...draft.subcategories, pending] : draft.subcategories;
    const body = {
      name: draft.name.trim(),
      slug: draft.slug,
      icon: draft.icon,
      subcategories: subs,
      visible: draft.visible,
      featured: draft.visible && draft.featured,
      description: draft.description.trim(),
    };
    setSaving(true);
    try {
      if (draft.id) {
        const before = list.find((c) => c.id === draft.id);
        replace(await catalogApi.updateCategory(draft.id, body));
        if (before && before.name !== body.name) refreshProductsIfLoaded();
        notify('Category updated');
      } else {
        const created = await catalogApi.createCategory(body);
        set((d) => ({ ...d, categories: [...d.categories, created] }));
        notify('Category created');
      }
      setDraft(null);
    } catch (ex) {
      setSaveError(apiErrorMessage(ex));
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (c: AdminCategory) => { setMoveTo(''); setToDelete(c); };
  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const r = await catalogApi.deleteCategory(toDelete.id, moveTo ? Number(moveTo) : undefined);
      await reload(); // counts changed
      if (r.moved) refreshProductsIfLoaded();
      notify(r.moved ? `Category deleted — ${r.moved} product${r.moved === 1 ? '' : 's'} moved to ${r.movedTo}` : 'Category deleted');
      setToDelete(null);
    } catch (e) {
      fail(e);
    } finally {
      setDeleting(false);
    }
  };

  const deleteCount = toDelete?.products ?? 0;

  return (
    <>
      <PageHeader
        title="Categories"
        description="Organize products into categories and subcategories. Order here is the order shown in the store."
        actions={editable && <button type="button" className={btn.primary} onClick={() => openEdit()}><Plus size={16} /> Add category</button>}
      />

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <SearchInput value={q} onChange={setQ} placeholder="Search categories" />
          <p className="text-sm text-[#475467]">
            {list.length} categories · {onHomepage} shown on homepage · {hidden} hidden
            {uncategorised > 0 && <> · <span className="text-[#B54708]">{uncategorised} product{uncategorised === 1 ? '' : 's'} uncategorised</span></>}
          </p>
        </div>
        {q && editable && <p className="px-4 -mt-2 pb-3 text-xs text-[#667085]">Clear the search to reorder categories.</p>}
        {!list.length && (loading || error) ? (
          <LoadState loading={loading} error={error} onRetry={reload} />
        ) : (
          <Table
            head={
              <>
                {editable && <th className={th + ' w-20'}>Order</th>}
                <th className={th}>Category</th>
                <th className={th}>Subcategories</th>
                <th className={th + ' text-right'}>Products</th>
                <th className={th}>Visible</th>
                <th className={th}>On homepage</th>
                <th className={th + ' w-24'}><span className="sr-only">Actions</span></th>
              </>
            }
            empty={rows.length === 0 && (
              <EmptyRows
                title={q ? 'No categories found' : 'No categories yet'}
                message={q ? 'Try a different search term.' : 'Create a category to start organizing products.'}
                action={editable && !q ? <button type="button" className={btn.primary} onClick={() => openEdit()}><Plus size={16} /> Add category</button> : undefined}
              />
            )}
          >
            {rows.map((c) => {
              const i = list.findIndex((x) => x.id === c.id);
              const busy = busyId === c.id;
              return (
                <tr key={c.id} className={`hover:bg-[#F9FAFB] ${c.visible ? '' : 'opacity-70'}`}>
                  {editable && (
                    <td className={td}>
                      <div className="flex gap-0.5">
                        <button type="button" className={btn.icon + ' w-7 h-7'} disabled={i === 0 || !!q} onClick={() => move(i, -1)} aria-label={`Move ${c.name} up`}><ArrowUp size={15} /></button>
                        <button type="button" className={btn.icon + ' w-7 h-7'} disabled={i === list.length - 1 || !!q} onClick={() => move(i, 1)} aria-label={`Move ${c.name} down`}><ArrowDown size={15} /></button>
                      </div>
                    </td>
                  )}
                  <td className={td}>
                    <button type="button" disabled={!editable} onClick={() => openEdit(c)} className="flex items-center gap-3 min-w-[180px] text-left group disabled:cursor-default">
                      <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-brand-50 shrink-0">
                        {c.icon ? <img src={c.icon} alt="" className="w-6 h-6 object-contain" /> : <ImagePlus size={18} className="text-brand-700" />}
                      </span>
                      <span>
                        <span className="block font-medium text-[#101828] group-enabled:group-hover:text-brand-700">{c.name}</span>
                        <span className="block text-xs text-[#667085]">/category/{c.slug}</span>
                      </span>
                    </button>
                  </td>
                  <td className={td}>
                    {c.subcategories.length ? (
                      <div className="flex flex-wrap gap-1 max-w-[340px]">
                        {c.subcategories.slice(0, 4).map((s) => <span key={s} className="px-2 py-0.5 rounded-md bg-[#F2F4F7] text-xs text-[#344054]">{s}</span>)}
                        {c.subcategories.length > 4 && <span className="px-2 py-0.5 text-xs text-[#667085]" title={c.subcategories.slice(4).join(', ')}>+{c.subcategories.length - 4} more</span>}
                      </div>
                    ) : <span className="text-xs text-[#98A2B3]">None</span>}
                  </td>
                  <td className={td + ' text-right tabular-nums font-medium text-[#101828]'}>{c.products}</td>
                  <td className={td}>
                    <Toggle
                      label={`${c.name} visible`}
                      checked={c.visible}
                      disabled={!editable || busy}
                      onChange={(v) => patch(c, { visible: v }, v ? `${c.name} is visible in the store` : `${c.name} hidden from the store${c.featured ? ' and homepage' : ''}`)}
                    />
                  </td>
                  <td className={td}>
                    <Toggle
                      label={`${c.name} on homepage`}
                      checked={c.visible && c.featured}
                      disabled={!editable || !c.visible || busy}
                      title={!c.visible ? 'Make the category visible to show it on the homepage' : undefined}
                      onChange={(v) => patch(c, { featured: v }, v ? `${c.name} added to the homepage` : `${c.name} removed from the homepage`)}
                    />
                  </td>
                  <td className={td + ' text-right whitespace-nowrap'}>
                    {editable && (
                      <>
                        <button type="button" className={btn.icon} onClick={() => openEdit(c)} aria-label={`Edit ${c.name}`}><Pencil size={17} /></button>
                        <button type="button" className={btn.icon + ' hover:text-[#B42318]'} onClick={() => openDelete(c)} aria-label={`Delete ${c.name}`}><Trash2 size={17} /></button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <Drawer
        open={!!draft}
        onClose={() => !saving && setDraft(null)}
        title={draft?.id ? 'Edit category' : 'New category'}
        footer={<><button type="button" className={btn.secondary} onClick={() => setDraft(null)} disabled={saving}>Cancel</button><button className={btn.primary} form="cat-form" type="submit" disabled={saving || iconUploading}>{saving ? 'Saving…' : 'Save category'}</button></>}
      >
        {draft && (
          <form id="cat-form" onSubmit={save} noValidate className="flex flex-col gap-5">
            {saveError && <div role="alert" className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">{saveError}</div>}
            <div className="flex items-center gap-4">
              <label className="flex flex-col items-center justify-center w-20 h-20 rounded-xl border-2 border-dashed border-[#D0D5DD] bg-[#F9FAFB] cursor-pointer hover:border-brand-300 shrink-0">
                {iconUploading ? <Loader2 size={22} className="animate-spin text-brand-700" /> : draft.icon ? <img src={draft.icon} alt="" className="w-10 h-10 object-contain" /> : <ImagePlus size={22} className="text-[#667085]" />}
                <input type="file" accept="image/svg+xml,image/png,image/webp,image/jpeg" className="sr-only" onChange={(e) => { void uploadIcon(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <div className="flex flex-col gap-1">
                <p className="text-xs text-[#667085]">Category icon. SVG or PNG, square, at least 64×64px. Shown on the homepage grid.</p>
                {draft.icon && <button type="button" className="self-start text-xs font-semibold text-[#475467] hover:text-[#B42318]" onClick={() => setDraft({ ...draft, icon: '' })}>Remove icon</button>}
              </div>
            </div>
            <Field label="Name" required error={showErr('name')}>
              <input className={input} value={draft.name} maxLength={40} onChange={(e) => setDraft({ ...draft, name: e.target.value, slug: slugTouched ? draft.slug : slugify(e.target.value) })} autoFocus />
            </Field>
            <Field label="URL" required error={showErr('slug')} hint={`tallyshop.co.ke/category/${draft.slug || '…'}`}>
              <input className={input} value={draft.slug} maxLength={80} onChange={(e) => { setSlugTouched(true); setDraft({ ...draft, slug: slugify(e.target.value) }); }} />
            </Field>
            {draft.id && list.find((c) => c.id === draft.id)?.slug !== draft.slug && (
              <p className="-mt-3 text-xs text-[#B54708]">Changing the URL breaks existing links to this category.</p>
            )}
            <Field label="Description" hint="Optional, shown at the top of the category page">
              <textarea rows={3} className={textarea} value={draft.description} maxLength={300} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-[#344054]">Subcategories <span className="font-normal text-[#667085]">({draft.subcategories.length})</span></span>
              <div className="flex gap-2">
                <input className={input} value={subText} onChange={(e) => { setSubText(e.target.value); setSubError(''); }} onKeyDown={onSubKey} placeholder="Add a subcategory and press Enter" maxLength={40} />
                <button type="button" className={btn.secondary} onClick={addSub} disabled={!subText.trim()}>Add</button>
              </div>
              {subError && <p className="text-sm text-[#D92D20]">{subError}</p>}
              <ul className="flex flex-col divide-y divide-[#EAECF0] rounded-lg border border-[#EAECF0] empty:hidden">
                {draft.subcategories.map((s, i) => (
                  <li key={s} className="flex items-center gap-1 px-2 py-1.5 text-sm text-[#344054]">
                    <button type="button" className={btn.icon + ' w-6 h-6'} disabled={i === 0} onClick={() => moveSub(i, -1)} aria-label={`Move ${s} up`}><ArrowUp size={13} /></button>
                    <button type="button" className={btn.icon + ' w-6 h-6'} disabled={i === draft.subcategories.length - 1} onClick={() => moveSub(i, 1)} aria-label={`Move ${s} down`}><ArrowDown size={13} /></button>
                    <span className="flex-1 ml-1">{s}</span>
                    <button type="button" className="p-1 text-[#98A2B3] hover:text-[#B42318]" onClick={() => setDraft({ ...draft, subcategories: draft.subcategories.filter((x) => x !== s) })} aria-label={`Remove ${s}`}><X size={16} /></button>
                  </li>
                ))}
              </ul>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm text-[#344054]">
              Visible in store
              <Toggle label="Visible" checked={draft.visible} onChange={(v) => setDraft({ ...draft, visible: v })} />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm text-[#344054]">
              <span>Show on homepage “Popular Categories”{!draft.visible && <span className="block text-xs text-[#667085]">Only visible categories can be shown.</span>}</span>
              <Toggle label="Featured" checked={draft.visible && draft.featured} disabled={!draft.visible} onChange={(v) => setDraft({ ...draft, featured: v })} />
            </label>
          </form>
        )}
      </Drawer>

      <Modal
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        title={`Delete “${toDelete?.name}”?`}
        description={deleteCount ? `${deleteCount} product${deleteCount === 1 ? ' is' : 's are'} in this category. Choose where to move ${deleteCount === 1 ? 'it' : 'them'}.` : 'This category has no products. This can’t be undone.'}
        footer={<><button type="button" className={btn.secondary} onClick={() => setToDelete(null)} disabled={deleting}>Cancel</button><button type="button" className={btn.danger} onClick={confirmDelete} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete category'}</button></>}
      >
        {deleteCount > 0 && toDelete && (
          <Field label="Move products to">
            <select className={input} value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
              <option value="">Leave uncategorised</option>
              {list.filter((c) => c.id !== toDelete.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        )}
      </Modal>
      {toasts}
    </>
  );
}
