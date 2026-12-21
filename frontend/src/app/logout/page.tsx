'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';

export default function LogoutPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const { clearUserCart } = useCart();

  useEffect(() => {
    clearUserCart();
    logout();
    const timer = setTimeout(() => {
      router.push('/login');
    }, 500);
    return () => clearTimeout(timer);
  }, [clearUserCart, logout, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
      <div className="text-center">
        <div className="text-sm text-slate-600">Signing out...</div>
      </div>
    </div>
  );
}
