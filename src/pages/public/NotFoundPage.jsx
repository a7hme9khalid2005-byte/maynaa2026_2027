import { Link } from 'react-router-dom'
import Navbar from '../../components/common/Navbar'
import Footer from '../../components/common/Footer'
import { Compass, Home, ArrowRight } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="min-h-screen font-almarai bg-[#F0F3F8] flex flex-col justify-between" dir="rtl">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-6 pt-28 pb-16">
        <div className="max-w-lg w-full bg-white rounded-3xl p-8 md:p-10 shadow-sm border border-gray-100 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-[#FFF4EB] border border-[#FB8731]/25 flex items-center justify-center text-[#FB8731] mx-auto">
            <Compass className="w-10 h-10 stroke-[1.8]" />
          </div>

          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-[#F1F5F9] text-[#011222] text-xs font-black tracking-widest font-mono">
              404
            </span>
            <h1 className="text-2xl md:text-3xl font-black text-[#011222]">
              الصفحة غير موجودة
            </h1>
            <p className="text-sm text-[#64748B] leading-relaxed">
              عذراً، المسار الذي تحاول الوصول إليه غير متوفر أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية أو استكشاف خدماتنا.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#FB8731] hover:bg-[#E06F1B] text-white rounded-xl font-bold text-sm shadow-sm transition-colors"
            >
              <Home className="w-4 h-4" />
              العودة للرئيسية
            </Link>
            <Link
              to="/services"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#F8FAFC] hover:bg-gray-100 text-[#011222] border border-gray-200 rounded-xl font-bold text-sm transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              تصفح الخدمات
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
