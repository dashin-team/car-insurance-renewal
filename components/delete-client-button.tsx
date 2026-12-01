"use client";

import { removeClient } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function DeleteClientButton({ id, name, plate }: { id: number; name: string; plate: string }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="outline" className="h-10 bg-white text-destructive" />}>
        刪除
      </AlertDialogTrigger>
      <AlertDialogContent className="max-w-sm sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>刪除這筆保單？</AlertDialogTitle>
          <AlertDialogDescription>
            {name}（{plate}）會從你的客戶名單移除。這個動作無法復原，也不會影響其他夥伴的資料。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <form action={removeClient}>
            <input type="hidden" name="id" value={id} />
            <AlertDialogAction type="submit" className="bg-destructive text-white hover:bg-destructive/90">
              確認刪除
            </AlertDialogAction>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
