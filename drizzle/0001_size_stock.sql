CREATE TABLE `product_stock` (
	`product_id` text NOT NULL,
	`size` text NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`product_id`, `size`),
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "product_stock_non_negative" CHECK("product_stock"."quantity" >= 0)
);
--> statement-breakpoint
ALTER TABLE `products` ADD `show_illustration` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `stock_movements` ADD `size` text;--> statement-breakpoint
ALTER TABLE `stock_reservations` ADD `size` text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Existing products: one row per size. The current total is placed on the
-- first size so nothing is lost; split it properly in Admin → Products.
INSERT INTO `product_stock` (`product_id`, `size`, `quantity`)
SELECT p.`id`, j.`value`, CASE WHEN j.`key` = 0 THEN p.`stock` ELSE 0 END
FROM `products` p, json_each(p.`sizes`) j;--> statement-breakpoint
DELETE FROM `stock_reservations`;
