import { PostComposerModule } from "@/components/modules/PostComposerModule";
export default function AdminComposerPage() {
  return <PostComposerModule isAdmin={true} />;
}
