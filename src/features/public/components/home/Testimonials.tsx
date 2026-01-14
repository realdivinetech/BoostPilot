import { siteConfig } from "@/config/site";
import { Star, Quote } from "lucide-react";

export function Testimonials() {
  return (
    <section className="py-32 overflow-hidden">
      <div className="container mx-auto px-6">
        <div className="flex flex-col md:flex-row items-end justify-between gap-8 mb-24">
          <div className="max-w-2xl">
            <h4 className="text-blue-500 text-xs font-black uppercase tracking-[0.4em] mb-4">Client Feedback</h4>
            <h2 className="text-4xl md:text-6xl font-black text-white tracking-tighter uppercase leading-[0.9]">
              Trusted By <br /><span className="text-white/20">Digital Creators</span>
            </h2>
          </div>
          <div className="flex items-center gap-4 pb-2">
            <div className="flex -space-x-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="w-12 h-12 rounded-full border-4 border-black bg-white/10" />
              ))}
            </div>
            <div className="text-sm font-black text-white uppercase tracking-widest">
              4.9/5 <span className="text-white/20">Rating</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            {
              name: "Alex Rivera",
              role: "Content Creator",
              text: "BoostPilot has completely changed how I manage my social media growth. The speed of delivery is unmatched.",
              rating: 5
            },
            {
              name: "Sarah Jenkins",
              role: "Digital Marketer",
              text: "The best SMM panel I've used. Their Telegram Mini App is so convenient for placing orders on the go.",
              rating: 5
            },
            {
              name: "David Chen",
              role: "E-commerce Owner",
              text: "Reliable, fast, and great support. BoostPilot is my go-to for all my social media automation needs.",
              rating: 5
            }
          ].map((testimonial) => (
            <div key={testimonial.name} className="p-10 rounded-[3rem] bg-white/[0.02] border border-white/5 relative group hover:border-white/10 transition-all">
              <Quote className="w-10 h-10 text-white/5 absolute top-10 right-10 group-hover:text-blue-500/10 transition-colors" />
              <div className="flex gap-1 mb-6">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star key={i} className="w-3 h-3 text-blue-500 fill-current" />
                ))}
              </div>
              <p className="text-white/60 font-medium leading-relaxed mb-8 italic">
                &quot;{testimonial.text}&quot;
              </p>
              <div>
                <div className="text-sm font-black text-white uppercase tracking-widest mb-1">{testimonial.name}</div>
                <div className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">{testimonial.role}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
