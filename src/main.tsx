import React, { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

type BoundaryState = { error: Error | null };

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NEXOR CHAT render error:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      const message = this.state.error?.message || 'خطای نامشخص در نمایش برنامه';
      return (
        <main dir="rtl" style={{
          minHeight: '100dvh', display: 'grid', placeItems: 'center',
          padding: 22, background: '#f6f8fa', color: '#202a34',
          fontFamily: 'system-ui,Tahoma,Arial,sans-serif'
        }}>
          <section style={{
            width: '100%', maxWidth: 520, padding: 22, borderRadius: 20,
            background: '#fff', border: '1px solid #e5eaf0',
            boxShadow: '0 12px 40px rgba(25,45,65,.08)'
          }}>
            <div style={{ color: '#d9485f', fontSize: 12, fontWeight: 800 }}>NEXOR CHAT · خطای اجرا</div>
            <h1 style={{ margin: '12px 0 8px', fontSize: 20 }}>صفحه با خطا متوقف شد</h1>
            <p style={{ margin: '0 0 14px', color: '#687586', fontSize: 13, lineHeight: 1.9 }}>
              صفحه سفید نمی‌ماند؛ متن خطا را برای تشخیص دقیق نمایش می‌دهیم.
            </p>
            <pre style={{
              direction: 'ltr', textAlign: 'left', whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere', padding: 12, borderRadius: 12,
              background: '#f1f4f7', color: '#384554', fontSize: 11,
              lineHeight: 1.7, maxHeight: 180, overflow: 'auto'
            }}>{message}</pre>
            <button onClick={() => window.location.reload()} style={{
              width: '100%', marginTop: 16, padding: '12px 16px',
              border: 0, borderRadius: 12, background: '#168fc8',
              color: '#fff', fontWeight: 800, fontSize: 13
            }}>بارگذاری دوباره برنامه</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const root = document.getElementById('root');
if (!root) throw new Error('Root element was not found.');

createRoot(root).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
