import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Welcome = () => (
  <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/40">
    <CardHeader className="px-4">
      <CardTitle className="text-amber-900 dark:text-amber-100">
        DEMO — ข้อมูลสมมติ
      </CardTitle>
    </CardHeader>
    <CardContent className="px-4 text-sm text-amber-900 dark:text-amber-100 space-y-3">
      <p>
        ระบบนี้เป็นตัวอย่างสาธิต <strong>ServiceFlow CRM</strong> สำหรับธุรกิจบริการด้าน
        IT พัฒนาโดย <strong>Limit Code Studio</strong>
      </p>
      <p>
        ชื่อบริษัท ผู้ติดต่อ และตัวเลขทั้งหมดเป็นข้อมูลสมมติ
        ทดลองเพิ่ม/แก้ไขข้อมูลได้อิสระ ข้อมูลจะรีเซ็ตเมื่อรีโหลดหน้า
      </p>
    </CardContent>
  </Card>
);
