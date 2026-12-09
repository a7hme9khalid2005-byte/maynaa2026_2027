import Navbar from '../../components/common/Navbar'
import Footer from '../../components/common/Footer'
import { ShieldCheck, ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export default function TermsAndConditionsPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen font-almarai bg-[#F0F3F8] flex flex-col justify-between" dir="rtl">
      <Navbar />

      <main className="flex-1 py-32 px-4 sm:px-6 relative overflow-hidden flex items-center justify-center">
        {/* Background glow & accents */}
        <div className="absolute top-20 left-10 w-72 h-72 bg-[#FB8731]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-72 h-72 bg-[#011222]/5 rounded-full blur-3xl pointer-events-none" />

        {/* Outer Container with decorative graphics matching XD */}
        <div className="relative z-10 w-full max-w-5xl my-auto">
          {/* Back button & Title */}
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl sm:text-4xl font-black text-[#011222]">
              الشروط والأحكام
            </h1>

            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) {
                  navigate(-1)
                } else {
                  navigate('/')
                }
              }}
              className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 text-[#011222] px-4 py-2 rounded-full border border-gray-200/90 shadow-sm text-xs font-bold transition-all cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>الرجوع</span>
            </button>
          </div>

          {/* Decorative Top-Left Orange Blob (matching XD) */}
          <div className="absolute -top-6 -left-6 w-20 h-20 rounded-full bg-[#FB8731]/80 pointer-events-none -z-10 blur-xs" />

          {/* Decorative Bottom-Left Orange Dots (matching XD) */}
          <div className="absolute -bottom-7 left-8 flex items-center gap-1.5 pointer-events-none -z-10">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FB8731]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FB8731]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FB8731]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FB8731]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FB8731]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FB8731]" />
          </div>

          {/* Decorative Bottom-Right Modern Orange Wave (matching XD) */}
          <div className="absolute -bottom-8 -right-8 w-48 h-40 bg-gradient-to-tl from-[#FB8731] via-[#FB8731]/70 to-transparent rounded-tl-[100px] pointer-events-none -z-10 opacity-90" />

          {/* Main Cards Area (matching XD screenshot layout) */}
          <div className="space-y-4">
            
            {/* Top 3-Columns Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Column 1 (Far Right in RTL): مقدمة + مسؤوليات المستخدم */}
              <div className="flex flex-col gap-4">
                {/* Card 1: مقدمة */}
                <div className="bg-white rounded-3xl p-6 shadow-md border border-gray-200/90 text-right flex-1 flex flex-col justify-center">
                  <h2 className="text-lg font-black text-[#011222] mb-2.5">مقدمة</h2>
                  <p className="text-xs sm:text-sm text-[#475569] leading-relaxed font-semibold">
                    مرحباً بكم في منصة ميناء، توضح هذه الشروط والأحكام الشروط التي تحكم استخدامك لخدماتنا وموقعنا، باستمرار استخدامك فإنك توافق على الالتزام بها.
                  </p>
                </div>

                {/* Card 2: مسؤوليات المستخدم */}
                <div className="bg-white rounded-3xl p-6 shadow-md border border-gray-200/90 text-right flex-1 flex flex-col justify-center">
                  <h2 className="text-lg font-black text-[#011222] mb-3">مسؤوليات المستخدم</h2>
                  <ul className="space-y-2 text-xs sm:text-sm text-[#475569]">
                    <li className="flex items-start gap-1.5">
                      <span className="text-[#FB8731] text-base leading-none mt-0.5">•</span>
                      <span>
                        <strong className="text-[#011222]">دقة البيانات:</strong> الالتزام بتقديم بيانات صحيحة ومحدثة عند التسجيل وطرح طلبات الشحن.
                      </span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-[#FB8731] text-base leading-none mt-0.5">•</span>
                      <span>
                        <strong className="text-[#011222]">الاستخدام النظامي:</strong> يُحظر استخدام المنصة أو أي من خدماتها لأغراض غير قانونية أو مخالفة للأنظمة.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Column 2 (Center in RTL): شروط الخدمة العامة (Large Vertical Card) */}
              <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-md border border-gray-200/90 text-right flex flex-col justify-between">
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-[#011222] mb-4 text-center">
                    شروط الخدمة العامة
                  </h2>

                  <div className="space-y-4 text-xs sm:text-sm leading-relaxed text-[#475569]">
                    {/* Point 1 */}
                    <div className="flex items-start gap-1.5">
                      <span className="text-[#FB8731] text-base leading-none mt-0.5">•</span>
                      <div>
                        <strong className="text-[#FB8731]">أهلية المستخدم:</strong>{' '}
                        <span>يجب أن يكون المستخدم بالغاً السن القانوني أو ممثلاً مفوضاً لمنشأة تجارية لتحمل الالتزامات التعاقدية للشحنات.</span>
                      </div>
                    </div>

                    {/* Point 2 */}
                    <div className="flex items-start gap-1.5">
                      <span className="text-[#FB8731] text-base leading-none mt-0.5">•</span>
                      <div>
                        <strong className="text-[#FB8731]">الوصول إلى الحساب:</strong>{' '}
                        <span>أنت مسؤول مسؤولية كاملة عن الحفاظ على سرية بيانات حسابك وكلمة المرور، وعن أي نشاط يتم من خلاله.</span>
                      </div>
                    </div>

                    {/* Point 3 */}
                    <div className="flex items-start gap-1.5">
                      <span className="text-[#FB8731] text-base leading-none mt-0.5">•</span>
                      <div>
                        <strong className="text-[#FB8731]">رسوم الاشتراك والخدمة:</strong>{' '}
                        <span>تُحتسب رسوم الباقات وعمولات الوساطة اللوجستية وفق التسعير المعلن وقت تأكيد العرض وتصدر بها فواتير ضريبية مستحقة خلال 14 يوماً.</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Column 3 (Far Left in RTL): النزاعات والتعويض + لوائح الشحن */}
              <div className="flex flex-col gap-4">
                {/* Card 1: النزاعات والتعويض */}
                <div className="bg-white rounded-3xl p-6 shadow-md border border-gray-200/90 text-right flex-1 flex flex-col justify-center">
                  <div className="mb-2">
                    <span className="inline-block bg-[#FB8731] text-white text-[11px] font-bold px-3 py-1 rounded-lg shadow-xs">
                      الالتزام والمطالبات
                    </span>
                  </div>
                  <div className="space-y-2 text-xs sm:text-sm text-[#475569] leading-relaxed">
                    <p>
                      <strong className="text-[#011222]">المطالبات والتأمين:</strong> تُرفع مطالبات الفقد أو التلف مدعومة ببوليصة الشحن ومحضر الاستلام خلال 7 أيام من التسليم.
                    </p>
                    <p>
                      <strong className="text-[#011222]">تسوية النزاعات:</strong> تخضع أي منازعات ناشئة عن العقود للأنظمة التجارية المعمول بها وتُعالج أولاً عبر مركز الدعم بالمنصة.
                    </p>
                  </div>
                </div>

                {/* Card 2: لوائح الشحن */}
                <div className="bg-white rounded-3xl p-6 shadow-md border border-gray-200/90 text-right flex-1 flex flex-col justify-center">
                  <h2 className="text-lg font-black text-[#011222] mb-2.5">لوائح الشحن</h2>
                  <div className="space-y-2 text-xs sm:text-sm text-[#475569] leading-relaxed">
                    <p>
                      <strong className="text-[#011222]">المواد المحظورة:</strong> يُمنع شحن المواد الخطرة أو المتفجرة أو السلع الممنوعة جمركياً دون تصاريح رسمية سارية.
                    </p>
                    <p>
                      <strong className="text-[#011222]">التعبئة والتغليف:</strong> يلتزم الشاحن بتغليف البضائع في عبوات محكمة ومقاومة للصدمات والرطوبة طوال مراحل النقل.
                    </p>
                  </div>
                </div>
              </div>

            </div>

            {/* Bottom Row: 2 Wide Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Bottom Card 1 (Right in RTL): حدود المسؤولية */}
              <div className="bg-white rounded-3xl p-6 shadow-md border border-gray-200/90 text-right">
                <h2 className="text-lg font-black text-[#011222] mb-2">حدود المسؤولية</h2>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed font-semibold">
                  لا تتحمل منصة ميناء مسؤولية التأخير الناتج عن القوة القاهرة أو التفتيش الجمركي أو عدم دقة المستندات المقدمة من العميل.
                </p>
              </div>

              {/* Bottom Card 2 (Left in RTL): شروط الدفع والأسعار */}
              <div className="bg-white rounded-3xl p-6 shadow-md border border-gray-200/90 text-right">
                <h2 className="text-lg font-black text-[#011222] mb-2">شروط الدفع والأسعار</h2>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed font-semibold">
                  تُقبل التحويلات البنكية الموثقة ووسائل الدفع المعتمدة بالمنصة، ويخضع الاسترداد للمراجعة خلال 7 أيام عمل قبل التنفيذ الفعلي للشحنة.
                </p>
              </div>
            </div>

            {/* Bottom Pill Bar under the box matching XD */}
            <div className="bg-white border border-gray-200/90 rounded-2xl px-6 py-3.5 flex items-center justify-between text-xs font-bold shadow-xs">
              {/* Active Tab: الشروط والاحكام */}
              <div className="flex items-center gap-2">
                <span className="text-[#011222] font-bold text-xs sm:text-sm border-b-2 border-[#FB8731] pb-0.5">
                  الشروط والأحكام
                </span>
              </div>

              {/* Left Brand Badge */}
              <div className="flex items-center gap-2.5" dir="ltr">
                <span className="text-gray-500 font-bold text-xs sm:text-sm">
                  MEYNAA Logistics 2026
                </span>
                <div className="w-6 h-6 rounded-lg bg-[#FB8731] flex items-center justify-center text-white shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
