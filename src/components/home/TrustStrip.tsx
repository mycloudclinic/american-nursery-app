import { ShieldCheck, Truck, Headphones } from 'lucide-react';

const ITEMS = [
  { icon: ShieldCheck, label: 'Arrive & Thrive Guarantee', sub: 'Healthy plants or we replace them' },
  { icon: Truck, label: 'Local Delivery Available', sub: 'Careful handling, fast turnaround' },
  { icon: Headphones, label: 'Expert Plant Advice', sub: 'Our team knows what grows here' },
];

/**
 * Horizontal trust strip with three value props.
 */
export function TrustStrip() {
  return (
    <section className="bg-muted/50 border-y">
      <div className="container mx-auto px-4 py-10 max-w-5xl">
        <div className="grid gap-8 sm:grid-cols-3 text-center">
          {ITEMS.map((item) => (
            <div key={item.label} className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <item.icon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-sm">{item.label}</h3>
              <p className="text-xs text-muted-foreground">{item.sub}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
