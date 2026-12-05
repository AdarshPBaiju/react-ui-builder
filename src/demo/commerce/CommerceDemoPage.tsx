import { EngineInput } from '../../ui-engine/react/primitives/EngineInput';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Check, Heart, Minus, Plus, Search, ShoppingBag, X } from 'lucide-react';
import { UIControlProvider } from '../../ui-engine/react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { Button } from '../../ui-engine/react/primitives/Button';
import { EngineButton } from '../../ui-engine/react/primitives/Button';
import { Badge } from '../../ui-engine/react/primitives/BadgeAvatar';

type Product = { id: number; name: string; category: string; price: number; color: string; image: string; label?: string };
const products: Product[] = [
  { id: 1, name: 'Arc lounge chair', category: 'Furniture', price: 1280, color: 'Oatmeal bouclé', image: 'photo-1567538096630-e0c55bd6374c', label: 'Bestseller' },
  { id: 2, name: 'Forma table lamp', category: 'Lighting', price: 340, color: 'Brushed brass', image: 'photo-1507473885765-e6ed057f782c', label: 'New' },
  { id: 3, name: 'Sculpted side table', category: 'Furniture', price: 620, color: 'Smoked oak', image: 'photo-1499933374294-4584851497cc' },
  { id: 4, name: 'Softline pendant', category: 'Lighting', price: 480, color: 'Warm white', image: 'photo-1513506003901-1e6a229e2d15' },
  { id: 5, name: 'Everyday ceramic set', category: 'Objects', price: 96, color: 'Chalk / set of 4', image: 'photo-1578749556568-bc2c40e68b61', label: 'Small batch' },
  { id: 6, name: 'Still wool throw', category: 'Textiles', price: 220, color: 'Moss / merino', image: 'photo-1600210492486-724fe5c67fb0' },
  { id: 7, name: 'Pebble vessel', category: 'Objects', price: 74, color: 'Natural stoneware', image: 'photo-1578500494198-246f612d3b3d' },
  { id: 8, name: 'Linen cushion', category: 'Textiles', price: 110, color: 'Ochre / linen', image: 'photo-1600166898405-da9535204843' },
];
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

const CommerceContent: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const [category, setCategory] = useState('Everything');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<number[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const closeCartRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showNotice = (message: string) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice(message);
    noticeTimerRef.current = setTimeout(() => setNotice(''), 2200);
  };
  useEffect(() => () => { if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current); }, []);
  const categories = ['Everything', 'Furniture', 'Lighting', 'Objects', 'Textiles'];
  const visible = useMemo(() => products.filter((p) => (category === 'Everything' || p.category === category) && `${p.name} ${p.color}`.toLowerCase().includes(query.toLowerCase())), [category, query]);
  const quantity = Object.values(cart).reduce((sum, n) => sum + n, 0);
  const cartItems = products.filter((p) => cart[p.id]);
  useEffect(() => {
    if (!cartOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    closeCartRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setCartOpen(false); return; }
      if (event.key !== 'Tab' || !drawerRef.current) return;
      const focusable = Array.from(drawerRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previous?.focus(); };
  }, [cartOpen]);
  const toggleFavorite = (id: number) => setFavorites((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
  const changeQuantity = (id: number, amount: number) => setCart((old) => { const next = { ...old, [id]: Math.max(0, (old[id] ?? 0) + amount) }; if (!next[id]) delete next[id]; return next; });
  return <div className="commerce" data-uie-root>
    <div className="commerce-announcement">Considered design for the everyday. Complimentary delivery over $150.</div>
    <header className="commerce-nav"><div className="commerce-nav-left"><EngineButton aria-label="Back to applications" onClick={onBack} className="commerce-back"><ArrowLeft size={17}/><span>Apps</span></EngineButton><nav aria-label="Shop navigation"><a href="#collection">Shop</a><a href="#story">Our approach</a><a href="#footer">Journal</a></nav></div><a className="commerce-wordmark" href="#top">FORM &amp; FIELD</a><div className="commerce-nav-right"><label className="commerce-search"><Search size={16}/><EngineInput aria-label="Search products" placeholder="Search the collection" value={query} onChange={e=>{setQuery(e.target.value); document.getElementById('collection')?.scrollIntoView({behavior:'smooth'});}} /></label><EngineButton className="commerce-cart-button" onClick={()=>setCartOpen(true)} aria-label={`Open bag, ${quantity} items`}><ShoppingBag size={19}/><span>Bag</span><b>{quantity}</b></EngineButton></div></header>
    <main id="top"><section className="commerce-hero"><img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=2200&q=85" alt="Sunlit living room with natural materials and sculptural furniture"/><div className="commerce-hero-copy"><span>Objects for a slower home</span><h1>Make room<br/>for better living.</h1><p>Quietly distinctive pieces, chosen for how they feel today and how they’ll live with you tomorrow.</p><a className="commerce-cta" href="#collection">Explore the collection <ArrowRight size={17}/></a></div><div className="commerce-hero-foot"><span>Designed to stay. Made to be lived in.</span><a href="#collection">Scroll to discover <ArrowDown size={14}/></a></div></section>
    <section className="commerce-note" id="story"><p>Good rooms aren’t assembled in a day. They gather slowly, around pieces with a point of view and materials that grow more beautiful with use.</p><span>Made thoughtfully, chosen carefully.</span></section>
    <section className="commerce-collection" id="collection"><div className="commerce-section-head"><div><h2>Considered essentials</h2><p>Small runs. Honest materials. A little more meaning in every room.</p></div><span>{visible.length} pieces</span></div><div className="commerce-filters" role="group" aria-label="Filter by category">{categories.map(c=><EngineButton key={c} aria-pressed={category===c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</EngineButton>)}</div>
    {visible.length ? <div className="commerce-grid">{visible.map(p=><article key={p.id} className="commerce-product"><div className="commerce-product-image"><img loading="lazy" src={`https://images.unsplash.com/${p.image}?auto=format&fit=crop&w=900&q=80`} alt={p.name}/>{p.label&&<Badge tone="neutral" variant="soft" className="commerce-product-badge">{p.label}</Badge>}<EngineButton className={`commerce-favorite ${favorites.includes(p.id)?'selected':''}`} aria-label={`${favorites.includes(p.id)?'Remove':'Add'} ${p.name} ${favorites.includes(p.id)?'from':'to'} wishlist`} aria-pressed={favorites.includes(p.id)} onClick={()=>toggleFavorite(p.id)}><Heart size={18} fill={favorites.includes(p.id)?'currentColor':'none'}/></EngineButton><Button size="sm" className="commerce-add" leftIcon={<Plus size={15}/>} onClick={()=>{changeQuantity(p.id,1);showNotice(`${p.name} added to your bag`);}}>Add to bag</Button></div><div className="commerce-product-meta"><div><h3>{p.name}</h3><p>{p.color}</p></div><span>{money(p.price)}</span></div></article>)}</div> : <div className="commerce-empty"><Search/><p>No pieces match “{query}”.</p><Button variant="outline" onClick={()=>{setQuery('');setCategory('Everything')}}>Clear search</Button></div>}</section>
    <section className="commerce-story"><img src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1500&q=85" alt="Warm, tactile interior with natural wood and linen"/><div><span>Buy less, choose well</span><h2>A home is a feeling,<br/>not a finished room.</h2><p>We work with independent makers and lasting materials to bring a little more intention to the everyday.</p><a href="#footer">Get to know us <ArrowRight size={16}/></a></div></section>
    <section className="commerce-service"><span>01 — Materials with a past and a future</span><span>02 — Small makers, lasting partnerships</span><span>03 — Delivery that takes care</span></section></main>
    <footer className="commerce-footer" id="footer"><a className="commerce-wordmark" href="#top">FORM &amp; FIELD</a><span>Thoughtful pieces for the spaces we call home.</span><a href="#collection">Shop the collection <ArrowRight size={15}/></a></footer>
    {notice&&<div className="commerce-toast" role="status"><Check size={17}/>{notice}</div>}
    {cartOpen&&<div className="commerce-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setCartOpen(false)}}><aside ref={drawerRef} className="commerce-drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title"><div className="commerce-drawer-head"><div><h2 id="bag-title">Your bag</h2><span>{quantity} {quantity===1?'piece':'pieces'}</span></div><EngineButton ref={closeCartRef} aria-label="Close bag" onClick={()=>setCartOpen(false)}><X/></EngineButton></div>{cartItems.length ? <><div className="commerce-cart-items">{cartItems.map(p=><article className="commerce-cart-item" key={p.id}><img src={`https://images.unsplash.com/${p.image}?auto=format&fit=crop&w=240&q=70`} alt=""/><div><h3>{p.name}</h3><p>{p.color}</p><strong>{money(p.price)}</strong><div className="commerce-qty"><EngineButton aria-label={`Remove one ${p.name}`} onClick={()=>changeQuantity(p.id,-1)}><Minus size={14}/></EngineButton><span>{cart[p.id]}</span><EngineButton aria-label={`Add one ${p.name}`} onClick={()=>changeQuantity(p.id,1)}><Plus size={14}/></EngineButton></div></div></article>)}</div><div className="commerce-cart-bottom"><p><span>Subtotal</span><strong>{money(cartItems.reduce((sum,p)=>sum+p.price*cart[p.id],0))}</strong></p><Button size="lg" className="commerce-checkout" onClick={()=>showNotice('Checkout demo — your bag is saved locally')}>Continue to checkout <ArrowRight size={17}/></Button><span>Shipping and taxes calculated at checkout.</span></div></> : <div className="commerce-empty-bag"><ShoppingBag size={30}/><p>Your bag is taking a quiet moment.</p><Button onClick={()=>setCartOpen(false)}>Explore the collection</Button></div>}</aside></div>}
  </div>;
};
export const CommerceDemoPage: React.FC<{onBackToMain?:()=>void}> = ({onBackToMain}) => <UIControlProvider config={uiControlConfig} scope="root"><CommerceContent onBack={onBackToMain}/></UIControlProvider>;
