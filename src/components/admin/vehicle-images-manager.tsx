"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, LoaderCircle, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/shared/action-button";
import { VehicleImage } from "@/components/shared/vehicle-image";
import { Button } from "@/components/ui/button";
import { deleteVehicleImageAction, reorderVehicleImagesAction, setVehicleImageHiddenAction } from "@/lib/actions/admin-catalogue";
import { cn } from "@/lib/utils";
import type { VehicleCategory, VehicleImage as Img } from "@/lib/types";

interface Props {
  vehicleId: string;
  images: Img[];
  category: VehicleCategory;
  bodyType: string | null;
}

/**
 * Admin gallery: drag photos to reorder (mouse, touch or keyboard), hide or
 * show them on the website, make one the main photo, or delete it.
 */
export function VehicleImagesManager({ vehicleId, images, category, bodyType }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(images);
  const [serverImages, setServerImages] = useState(images);
  const [saving, startSaving] = useTransition();

  // Take the server's copy whenever it changes (after a save, hide or delete).
  if (images !== serverImages) {
    setServerImages(images);
    setItems(images);
  }

  const sensors = useSensors(
    // A small movement or a short press starts a drag, so the buttons still click normally.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function save(next: Img[]) {
    const previous = items;
    setItems(next);
    startSaving(async () => {
      const result = await reorderVehicleImagesAction(vehicleId, next.map((i) => i.id));
      if (result.ok) {
        toast.success(result.message ?? "Order saved.");
        router.refresh();
      } else {
        setItems(previous);
        toast.error(result.error);
      }
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === over.id);
    if (from < 0 || to < 0) return;
    save(arrayMove(items, from, to));
  }

  function makeMain(id: string) {
    const from = items.findIndex((i) => i.id === id);
    if (from > 0) save(arrayMove(items, from, 0));
  }

  const mainId = items.find((i) => !i.is_hidden)?.id;
  const hiddenCount = items.filter((i) => i.is_hidden).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p>
          {items.length} image{items.length === 1 ? "" : "s"}
          {hiddenCount ? `, ${hiddenCount} hidden from the website` : ""}. Drag photos to change their order; the first visible
          photo is the main photo.
        </p>
        {saving ? (
          <span className="inline-flex items-center gap-1.5" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Saving order…
          </span>
        ) : null}
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((i) => i.id)} strategy={rectSortingStrategy}>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((img) => (
              <SortableImage
                key={img.id}
                image={img}
                vehicleId={vehicleId}
                category={category}
                bodyType={bodyType}
                isMain={img.id === mainId}
                disabled={saving}
                onMakeMain={() => makeMain(img.id)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableImage({
  image,
  vehicleId,
  category,
  bodyType,
  isMain,
  disabled,
  onMakeMain,
}: {
  image: Img;
  vehicleId: string;
  category: VehicleCategory;
  bodyType: string | null;
  isMain: boolean;
  disabled: boolean;
  onMakeMain: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: image.id, disabled });
  const caption = image.attribution ?? image.alt_text;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "overflow-hidden rounded-xl border bg-card",
        isDragging && "relative z-10 shadow-xl ring-2 ring-primary",
      )}
    >
      <div
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder: ${caption}`}
        className={cn("relative cursor-grab touch-none select-none active:cursor-grabbing", image.is_hidden && "opacity-40")}
      >
        <VehicleImage image={image} category={category} bodyType={bodyType} alt={image.alt_text} className="pointer-events-none aspect-[16/10]" sizes="33vw" />
        <span className="absolute right-2 top-2 rounded-md bg-background/80 p-1 text-muted-foreground" aria-hidden="true">
          <GripVertical className="size-4" />
        </span>
        {isMain ? (
          <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">Main photo</span>
        ) : null}
        {image.is_hidden ? (
          <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">Hidden</span>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2 p-2 text-xs">
        <span className="truncate text-muted-foreground" title={caption}>{caption}</span>
        <div className="flex shrink-0 items-center">
          {!isMain && !image.is_hidden ? (
            <Button size="icon-sm" variant="ghost" aria-label="Make main photo" title="Make main photo" disabled={disabled} onClick={onMakeMain}>
              <Star />
            </Button>
          ) : null}
          <ActionButton
            size="icon-sm"
            variant="ghost"
            aria-label={image.is_hidden ? "Show on website" : "Hide from website"}
            title={image.is_hidden ? "Show on website" : "Hide from website"}
            action={setVehicleImageHiddenAction.bind(null, image.id, vehicleId, !image.is_hidden)}
          >
            {image.is_hidden ? <EyeOff /> : <Eye />}
          </ActionButton>
          <ActionButton
            size="icon-sm"
            variant="ghost"
            aria-label="Delete image"
            title="Delete image"
            action={deleteVehicleImageAction.bind(null, image.id, vehicleId)}
            confirm={{ title: "Delete this image?", description: "It is removed for good. To keep it but stop showing it, hide it instead.", destructive: true, confirmLabel: "Delete" }}
          >
            <Trash2 />
          </ActionButton>
        </div>
      </div>
    </li>
  );
}
