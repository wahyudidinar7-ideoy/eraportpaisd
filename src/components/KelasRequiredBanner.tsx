import { AlertTriangle } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Card, CardContent } from '@/src/components/ui/card';
import type { KelasLevel } from '@/src/types/raport';

interface KelasRequiredBannerProps {
  onSelectKelas: (kelas: KelasLevel) => void;
}

export function KelasRequiredBanner({ onSelectKelas }: KelasRequiredBannerProps) {
  const levels: KelasLevel[] = [1, 2, 3, 4, 5, 6];

  return (
    <Card className="border-amber-300 bg-amber-50/70">
      <CardContent className="p-6 flex flex-col items-center text-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700 border border-amber-200">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1 max-w-md">
          <h2 className="text-lg font-semibold text-slate-900">
            Pilih Kelas dulu
          </h2>
          <p className="text-sm text-slate-600">
            Silakan pilih kelas terlebih dahulu untuk menampilkan Tujuan Pembelajaran, data siswa, penilaian, dan pencetakan raport PAI & BP.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {levels.map((k) => (
            <Button
              key={k}
              variant="default"
              size="default"
              onClick={() => onSelectKelas(k)}
            >
              Kelas {k}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
