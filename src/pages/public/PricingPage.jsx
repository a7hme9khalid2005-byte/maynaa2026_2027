import { useState } from 'react'
import Navbar from '../../components/common/Navbar'
import Footer from '../../components/common/Footer'
import { Link } from 'react-router-dom'
import { Warehouse, Truck, Plane, Ship, Calculator } from 'lucide-react'

const pricingPlans = [
  {
    id: 'warehouse',
    title: 'التخزين وإدارة المستودعات',
    subtitle: 'خدمات التخزين والتوزيع',
    icon: Warehouse,
    monthlyRate: 0.30,
    unit: 'لكل كجم',
    startFrom: 'تبدأ من',
  },
  {
    id: 'land',
    title: 'الشحن البري',
    subtitle: 'مثالي للشحنات خارج وداخل المدينة',
    icon: Truck,
    monthlyRate: 2.10,
    unit: 'لكل كجم',
    startFrom: 'تبدأ من',
  },
  {
    id: 'air',
    title: 'الشحن الجوي',
    subtitle: 'أسرع حل للشحنات الخفيفة والثمينة',
    icon: Plane,
    monthlyRate: 4.50,
    unit: 'لكل كجم',
    startFrom: 'تبدأ من',
  },
  {
    id: 'sea',
    title: 'الشحن البحري',
    subtitle: 'مثالي للشحنات الكبيرة وثقيلة الحجم',
    icon: Ship,
    monthlyRate: 1.20,
    unit: 'لكل كجم',
    startFrom: 'تبدأ من',
  },
]

const ANNUAL_DISCOUNT = 0.15

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState('monthly')
  const isAnnual = billingCycle === 'annual'
  return (
    <div className="min-h-screen font-almarai bg-[#F0F3F8]" dir="rtl">
      <Navbar />

      {/* Hero Header with Container Yard Sunset Background matching XD */}
      <section className="relative pt-20 overflow-hidden bg-[#011222]">
        <div className="relative w-full h-[220px] md:h-[260px] lg:h-[280px] overflow-hidden">
          <img
            src="/images/pricing-header.png"
            alt="الأسعار"
            className="w-full h-full object-cover object-center"
          />
          {/* Dark gradient overlay to ensure text legibility */}
          <div className="absolute inset-0 bg-gradient-to-l from-[#011222]/90 via-[#011222]/75 to-transparent pointer-events-none" />

          {/* Right-aligned Title & Subtitle matching XD */}
          <div className="absolute inset-0 max-w-[1500px] mx-auto px-6 md:px-16 flex items-center justify-end">
            <div className="max-w-xl text-right text-white space-y-1.5">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight drop-shadow-md">
                الأسعار
              </h1>
              <p className="text-sm md:text-base lg:text-lg text-white/95 leading-relaxed font-normal drop-shadow-sm">
                أسعار تنافسية تناسب جميع احتياجاتك
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Pricing Cards Row matching XD exactly */}
      <section className="py-12 md:py-16">
        <div className="max-w-[1400px] mx-auto px-6">
          {/* Monthly / Annual Contract Billing Toggle */}
          <div className="flex flex-col items-center justify-center mb-10 gap-3">
            <div className="inline-flex items-center p-1.5 bg-white rounded-2xl border border-gray-200 shadow-xs">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer ${
                  !isAnnual
                    ? 'bg-[#011222] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#011222]'
                }`}
              >
                فوترة شهرية
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-5 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  isAnnual
                    ? 'bg-[#011222] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#011222]'
                }`}
              >
                <span>تعاقد سنوي</span>
                <span className="px-2 py-0.5 rounded-full bg-[#FB8731] text-white text-[11px] font-black">
                  وفر 15%
                </span>
              </button>
            </div>
            <p className="text-xs text-[#64748B] font-medium">
              {isAnnual
                ? 'أسعار مخفضة للعقود اللوجستية السنوية الملتزمة بحجم شحن شهري منتظم'
                : 'الأسعار التقديرية القياسية للشحنات الشهرية والطلبات الفردية'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 justify-items-center">
            {pricingPlans.map((plan) => {
              const Icon = plan.icon
              const effectiveRate = isAnnual
                ? plan.monthlyRate * (1 - ANNUAL_DISCOUNT)
                : plan.monthlyRate
              return (
                <div
                  key={plan.id}
                  className="w-full max-w-[340px] bg-white rounded-2xl p-7 text-center shadow-xs border border-gray-100 flex flex-col justify-between hover:shadow-md transition-all duration-300 min-h-[380px]"
                >
                  {/* Top Area: Icon, Title, Subtitle */}
                  <div>
                    {/* Circular Icon */}
                    <div className="w-12 h-12 rounded-full bg-[#FFF4EB] border border-[#FB8731]/25 flex items-center justify-center text-[#FB8731] mx-auto mb-3 shadow-xs">
                      <Icon className="w-6 h-6 stroke-[2]" />
                    </div>

                    {/* Title */}
                    <h3 className="text-lg font-bold text-[#011222] mb-1">
                      {plan.title}
                    </h3>

                    {/* Subtitle */}
                    <p className="text-[#64748B] text-xs leading-relaxed min-h-[32px] flex items-center justify-center">
                      {plan.subtitle}
                    </p>
                  </div>

                  {/* Price Area */}
                  <div className="my-6">
                    <span className="text-xs text-[#64748B] block mb-1 font-medium">
                      {plan.startFrom}
                    </span>
                    <div className="text-4xl font-black text-[#011222] tracking-tight" dir="ltr">
                      ${effectiveRate.toFixed(2)}
                    </div>
                    {isAnnual && (
                      <div className="text-xs text-gray-400 line-through mt-0.5" dir="ltr">
                        ${plan.monthlyRate.toFixed(2)}
                      </div>
                    )}
                    <span className="text-xs text-[#64748B] block mt-1">
                      {plan.unit} ({isAnnual ? 'عقد سنوي' : 'فوترة شهرية'})
                    </span>
                  </div>

                  {/* Orange Action Button */}
                  <Link
                    to="/register"
                    className="inline-block w-full py-3 bg-[#FB8731] hover:bg-[#E06F1B] text-white rounded-xl font-bold text-sm shadow-sm transition-all"
                  >
                    احصل على السعر
                  </Link>
                </div>
              )
            })}
          </div>

          {/* Bottom Dark CTA Banner matching XD */}
          <div className="mt-12 bg-[#071726] rounded-2xl p-6 md:p-8 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-6 border border-white/5">
            {/* Right Side: Icon & Text (RTL start) */}
            <div className="flex items-center gap-4 text-right">
              <div className="w-14 h-14 rounded-2xl bg-[#0D263A] border border-white/10 flex items-center justify-center text-[#FB8731] shrink-0 shadow-xs">
                <Calculator className="w-7 h-7 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-xl md:text-2xl font-black text-white">
                  للحصول على عرض سعر مخصص
                </h3>
                <p className="text-white/80 text-xs md:text-sm mt-1">
                  تواصل معنا الآن للحصول على أفضل الأسعار
                </p>
              </div>
            </div>

            {/* Left Side: Button */}
            <Link
              to="/contact"
              className="bg-[#FB8731] hover:bg-[#E06F1B] text-white px-9 py-3 rounded-full font-bold text-sm md:text-base transition-all shadow-md shrink-0"
            >
              تواصل معنا
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
