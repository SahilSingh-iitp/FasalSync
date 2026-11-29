ALTER TABLE reviews ALTER COLUMN transaction_id DROP NOT NULL;
ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS purchase_order_item_id UUID REFERENCES purchase_order_items(id);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_one_target_check') THEN
    ALTER TABLE reviews ADD CONSTRAINT reviews_one_target_check
      CHECK (num_nonnulls(transaction_id, purchase_order_item_id) = 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_purchase_item_reviewer_key') THEN
    ALTER TABLE reviews ADD CONSTRAINT reviews_purchase_item_reviewer_key
      UNIQUE (purchase_order_item_id, reviewer_id);
  END IF;
END $$;
