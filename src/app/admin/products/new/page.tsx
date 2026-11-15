import { ProductForm } from "@/components/admin-product-form";
import { PageHeader } from "@/components/admin-ui";
import { PLACEHOLDER_STYLES } from "@/components/plate";
import { requireAdmin } from "@/lib/auth";
import { getCategories } from "@/lib/products";

export const metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await getCategories();
  return (
    <>
      <PageHeader title="Add product" description="Once saved, the product appears in its category, in search and — if ticked — under New Arrivals." />
      <ProductForm
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        placeholderStyles={PLACEHOLDER_STYLES}
        product={{
          name: "",
          sku: "",
          description: "",
          price: "",
          categoryId: "",
          sizeStock: ["XS", "S", "M", "L", "XL"].map((size) => ({ size, quantity: 0 })),
          colours: [],
          fabric: "",
          care: "",
          details: "",
          editionSize: null,
          placeholderStyle: "",
          images: [],
          isActive: true,
          isFeatured: false,
          isNew: true,
          showIllustration: false,
        }}
      />
    </>
  );
}
