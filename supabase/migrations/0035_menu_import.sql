-- Phase 13b: menu import from a spreadsheet. The app checks every row first; this applies the whole
-- file in one transaction, so a bad row can never leave half a menu behind. Nothing is deleted:
-- dishes not in the file stay as they are, and photos, schedules and kitchen stations are kept.
-- Run after 0034. Safe to re-run.

/*
 * p_categories: [{ en, ar, ur }]  created when no category has that English name (any case);
 *                                  an existing one gets the Arabic/Urdu names from the file.
 * p_items:      [{ id?, category, name_en, name_ar, name_ur, desc_en, desc_ar, desc_ur, price,
 *                  compare_at_price, is_deal, portions, spice_levels, allergens, available }]
 *                id present = update that dish (must belong to the restaurant); absent = new dish.
 * Errors: not_found, too_many_categories, too_many_items
 */
create or replace function public.tp_menu_import(p_restaurant_id uuid, p_categories jsonb, p_items jsonb)
returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare
  c jsonb;
  i jsonb;
  v_cat uuid;
  v_sort int;
  v_new_cats int := 0;
  v_created int := 0;
  v_updated int := 0;
begin
  perform 1 from restaurants where id = p_restaurant_id for update;
  if not found then raise exception 'not_found'; end if;

  for c in select * from jsonb_array_elements(coalesce(p_categories, '[]'::jsonb)) loop
    select id into v_cat from menu_categories where restaurant_id = p_restaurant_id and lower(name_en) = lower(c->>'en') limit 1;
    if v_cat is null then
      select coalesce(max(sort) + 1, 0) into v_sort from menu_categories where restaurant_id = p_restaurant_id;
      insert into menu_categories (restaurant_id, name_en, name_ar, name_ur, sort)
      values (p_restaurant_id, c->>'en', coalesce(nullif(c->>'ar', ''), c->>'en'), coalesce(nullif(c->>'ur', ''), c->>'en'), v_sort);
      v_new_cats := v_new_cats + 1;
    else
      update menu_categories
         set name_ar = coalesce(nullif(c->>'ar', ''), name_ar), name_ur = coalesce(nullif(c->>'ur', ''), name_ur)
       where id = v_cat;
    end if;
  end loop;
  if (select count(*) from menu_categories where restaurant_id = p_restaurant_id) > 30 then raise exception 'too_many_categories'; end if;

  for i in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_cat := null;
    if coalesce(i->>'category', '') <> '' then
      select id into v_cat from menu_categories where restaurant_id = p_restaurant_id and lower(name_en) = lower(i->>'category') limit 1;
    end if;
    if coalesce(i->>'id', '') <> '' then
      update menu_items set
        category_id = v_cat, name_en = i->>'name_en', name_ar = i->>'name_ar', name_ur = i->>'name_ur',
        desc_en = i->>'desc_en', desc_ar = i->>'desc_ar', desc_ur = i->>'desc_ur',
        price = (i->>'price')::numeric, compare_at_price = nullif(i->>'compare_at_price', '')::numeric,
        is_deal = (i->>'is_deal')::boolean, portions = i->'portions',
        spice_levels = array(select jsonb_array_elements_text(i->'spice_levels')),
        allergens = array(select jsonb_array_elements_text(i->'allergens')),
        available = (i->>'available')::boolean,
        back_at = case when (i->>'available')::boolean then null else back_at end
       where id = (i->>'id')::uuid and restaurant_id = p_restaurant_id;
      if not found then raise exception 'not_found'; end if;
      v_updated := v_updated + 1;
    else
      select coalesce(max(sort) + 1, 0) into v_sort from menu_items where restaurant_id = p_restaurant_id;
      insert into menu_items (restaurant_id, category_id, name_en, name_ar, name_ur, desc_en, desc_ar, desc_ur, price,
                              compare_at_price, is_deal, portions, spice_levels, allergens, available, sort)
      values (p_restaurant_id, v_cat, i->>'name_en', i->>'name_ar', i->>'name_ur', i->>'desc_en', i->>'desc_ar', i->>'desc_ur',
              (i->>'price')::numeric, nullif(i->>'compare_at_price', '')::numeric, (i->>'is_deal')::boolean, i->'portions',
              array(select jsonb_array_elements_text(i->'spice_levels')), array(select jsonb_array_elements_text(i->'allergens')),
              (i->>'available')::boolean, v_sort);
      v_created := v_created + 1;
    end if;
  end loop;
  if (select count(*) from menu_items where restaurant_id = p_restaurant_id) > 300 then raise exception 'too_many_items'; end if;

  return jsonb_build_object('categories', v_new_cats, 'created', v_created, 'updated', v_updated);
end $$;
revoke all on function public.tp_menu_import(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.tp_menu_import(uuid, jsonb, jsonb) to service_role;
