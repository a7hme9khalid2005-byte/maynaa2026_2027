import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || '' }
  }

  componentDidCatch(error, info) {
    console.error('[UI ErrorBoundary]:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-[#F4F6FA] flex items-center justify-center p-6 font-almarai"
          dir="rtl"
        >
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-xl border border-gray-100 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-black text-[#011222]">حدث خطأ غير متوقع أثناء عرض الصفحة</h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              نعتذر عن هذا الخلل. يمكنك إعادة تحميل الصفحة أو العودة للرئيسية.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FB8731] hover:bg-[#e07220] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة التحميل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' })
                  window.location.href = '/'
                }}
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-[#011222] hover:bg-gray-50 transition-colors cursor-pointer"
              >
                الرئيسية
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
