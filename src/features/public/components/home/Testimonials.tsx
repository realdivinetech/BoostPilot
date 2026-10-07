
import { Star, Quote } from "lucide-react";

export function Testimonials() {
  return (
    <section className="relative py-32 overflow-hidden">
      {/* Background accents */}
      <div className="absolute top-1/4 right-0 w-[600px] h-[600px] bg-pink-600/5 blur-[120px] rounded-full -z-10"></div>
      <div className="absolute bottom-1/4 left-0 w-[500px] h-[500px] bg-blue-600/5 blur-[120px] rounded-full -z-10"></div>

      <div className="container mx-auto px-6">
        <div className="flex flex-col md:flex-row items-end justify-between gap-8 mb-24">
          <div className="max-w-2xl">
            <p className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400 text-xs font-black uppercase tracking-[0.5em] mb-6">Client Feedback</p>
            <h2 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase leading-[0.85]">
              Trusted By <br /><span className="text-white/10">Digital Creators</span>
            </h2>
          </div>
          <div className="flex items-center gap-6 pb-2">
            <div className="flex -space-x-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className={`w-14 h-14 rounded-full border-4 border-black bg-gradient-to-br ${i % 2 === 0 ? 'from-blue-500/20 to-purple-500/20' : 'from-pink-500/20 to-orange-500/20'} backdrop-blur-sm`} />
              ))}
            </div>
            <div className="flex flex-col">
              <div className="text-lg font-black text-white tracking-tighter">
                4.9/5 <span className="text-white/50 uppercase text-xs tracking-widest ml-1">Rating</span>
              </div>
              <div className="flex gap-0.5 mt-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} className="w-3 h-3 text-blue-500 fill-current" />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {[
            {
              name: "Alex Rivera",
              role: "Content Creator",
              text: "BoostPilot has completely changed how I manage my social media growth. The speed of delivery is unmatched.",
              rating: 5,
              card: "hover:border-blue-500/30",
              glow: "from-blue-500/5",
              quote: "group-hover:text-blue-500/20",
              star: "text-blue-500",
              avatar: "bg-blue-500/10 text-blue-500"
            },
            {
              name: "Sarah Jenkins",
              role: "Digital Marketer",
              text: "The best SMM panel I've used. Their Telegram Mini App is so convenient for placing orders on the go.",
              rating: 5,
              card: "hover:border-purple-500/30",
              glow: "from-purple-500/5",
              quote: "group-hover:text-purple-500/20",
              star: "text-purple-500",
              avatar: "bg-purple-500/10 text-purple-500"
            },
            {
              name: "David Chen",
              role: "E-commerce Owner",
              text: "Reliable, fast, and great support. BoostPilot is my go-to for all my social media automation needs.",
              rating: 5,
              card: "hover:border-pink-500/30",
              glow: "from-pink-500/5",
              quote: "group-hover:text-pink-500/20",
              star: "text-pink-500",
              avatar: "bg-pink-500/10 text-pink-500"
            }
          ].map((testimonial) => (
            <div 
              key={testimonial.name} 
              className={`p-12 rounded-[3.5rem] bg-white/[0.03] border border-white/5 relative group ${testimonial.card} transition-all duration-500 overflow-hidden`}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${testimonial.glow} to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 -z-10`}></div>
              <Quote className={`w-12 h-12 text-white/5 absolute top-10 right-10 ${testimonial.quote} transition-colors duration-500`} />
              
              <div className="flex gap-1.5 mb-8">
                {[...Array(testimonial.rating)].map((_, i) => (
                  <Star key={i} className={`w-4 h-4 ${testimonial.star} fill-current drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]`} />
                ))}
              </div>
              
              <p className="text-white/70 text-lg font-medium leading-relaxed mb-10 italic">
                &quot;{testimonial.text}&quot;
              </p>
              
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl ${testimonial.avatar} flex items-center justify-center font-black`}>
                  {testimonial.name[0]}
                </div>
                <div>
                  <div className="text-base font-black text-white uppercase tracking-wider mb-0.5">{testimonial.name}</div>
                  <div className="text-[10px] font-black text-white/50 uppercase tracking-[0.3em]">{testimonial.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
