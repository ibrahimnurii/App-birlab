"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {ArrowLeft,ArrowRight,Command,CheckCircle2} from "lucide-react";

const features = ["Müştəri qeydiyyatı və loyalty xalları", "Cashback / bonus qaydaları", "Mükafatlar və hədiyyələr", "Kampaniyalar və push bildirişləri", "POS inteqrasiyası", "Müştəri analitikası"];
export default function LaunchApplicationPage() {
  const router = useRouter();
  const [appName,setAppName] = useState("");
  const [appDescription,setAppDescription] = useState("");
  const [appIconUrl,setAppIconUrl] = useState("");
  const [storeListingText,setStoreListingText] = useState("");
  const [privacyPolicyUrl,setPrivacyPolicyUrl] = useState("");
  const [selected,setSelected] = useState<string[]>([features[0],features[1],features[2],features[3]]);
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(e:React.FormEvent) {
    e.preventDefault(); setNotice(""); setBusy(true);
    try {
      const response = await fetch("/api/launch/application",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({appName,appDescription,appIconUrl,storeListingText,privacyPolicyUrl,requestedFeatures:selected})});
      const data = await response.json();
      if(!response.ok){setNotice(data.error||"Müraciət göndərilmədi.");return;}
      router.push("/launch/payment");
    } catch { setNotice("Serverə qoşulmaq mümkün olmadı. Yenidən yoxlayın."); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#0b0c12] px-5 py-8 text-[#f5f4fa]"><div className="mx-auto max-w-3xl"><Link href="/dashboard" className="inline-flex items-center gap-2 text-xs text-[#85889c]"><ArrowLeft size={14}/> Dashboard</Link><div className="mt-7 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[#b4f35a] text-[#11140a]"><Command size={20}/></div><div className="text-lg font-black">BIRLAB<span className="text-[#b4f35a]">.</span></div></div><section className="mt-8 rounded-3xl border border-white/[.08] bg-[#12141d] p-6 md:p-9"><div className="text-[10px] font-bold uppercase tracking-[2px] text-[#b4f35a]">App launch request</div><h1 className="mt-3 text-3xl font-semibold tracking-[-1px]">Tətbiq materiallarını təqdim et</h1><p className="mt-3 text-xs leading-6 text-[#85889c]">Bütün tələb olunan materialları göndərdikdən sonra 7 günlük icra müddəti başlayır. Yayımlanma ilkin qurulum ödənişi təsdiqləndikdən sonra aparılır.</p><div className="mt-5 flex gap-3 rounded-xl border border-[#b4f35a]/20 bg-[#b4f35a]/[.05] p-4 text-xs"><CheckCircle2 className="shrink-0 text-[#b4f35a]" size={17}/><div><b>Qiymət:</b> 299 ₼ ilkin qurulum + 79 ₼/ay SaaS abunəliyi. Bu mərhələdə 299 ₼ ilkin qurulum haqqı ödənilir.</div></div><form onSubmit={submit} className="mt-7 space-y-5"><label className="block text-xs text-[#c4c5d0]">Tətbiqin adı *<input required maxLength={191} value={appName} onChange={e=>setAppName(e.target.value)} placeholder="Məs. Hədiyyə Club" className="mt-2 w-full rounded-xl border border-white/[.09] bg-[#0b0c12] px-4 py-3 text-sm outline-none"/></label><label className="block text-xs text-[#c4c5d0]">Tətbiq haqqında məlumat *<textarea required minLength={20} value={appDescription} onChange={e=>setAppDescription(e.target.value)} placeholder="Biznesiniz, müştərilər və tətbiqin məqsədi barədə..." className="mt-2 min-h-28 w-full rounded-xl border border-white/[.09] bg-[#0b0c12] px-4 py-3 text-sm outline-none"/></label><label className="block text-xs text-[#c4c5d0]">Tətbiq ikonası URL (HTTPS, varsa)<input type="url" value={appIconUrl} onChange={e=>setAppIconUrl(e.target.value)} placeholder="https://..." className="mt-2 w-full rounded-xl border border-white/[.09] bg-[#0b0c12] px-4 py-3 text-sm outline-none"/></label><label className="block text-xs text-[#c4c5d0]">App Store / Google Play təqdimat mətni *<textarea required value={storeListingText} onChange={e=>setStoreListingText(e.target.value)} placeholder="Store-da görünəcək qısa və uzun təsvir..." className="mt-2 min-h-28 w-full rounded-xl border border-white/[.09] bg-[#0b0c12] px-4 py-3 text-sm outline-none"/></label><label className="block text-xs text-[#c4c5d0]">Privacy Policy URL *<input required type="url" value={privacyPolicyUrl} onChange={e=>setPrivacyPolicyUrl(e.target.value)} placeholder="https://yourdomain.az/privacy" className="mt-2 w-full rounded-xl border border-white/[.09] bg-[#0b0c12] px-4 py-3 text-sm outline-none"/></label><div><div className="text-xs text-[#c4c5d0]">Tətbiqdə tələb olunan funksiyalar *</div><div className="mt-3 grid gap-2 sm:grid-cols-2">{features.map(f=><label key={f} className="flex items-center gap-3 rounded-xl border border-white/[.07] p-3 text-xs"><input type="checkbox" checked={selected.includes(f)} onChange={e=>setSelected(old=>e.target.checked?[...old,f]:old.filter(x=>x!==f))} className="accent-[#b4f35a]"/>{f}</label>)}</div></div>{notice&&<div role="alert" className="rounded-xl border border-red-400/20 bg-red-400/[.06] p-3 text-xs text-red-300">{notice}</div>}<button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#b4f35a] py-3.5 text-xs font-bold text-[#14170c] disabled:opacity-50">{busy?"Göndərilir...":"Materialları təqdim et"}<ArrowRight size={14}/></button></form></section></div></main>
}
