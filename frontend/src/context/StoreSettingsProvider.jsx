import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { StoreSettingsContext } from './storeSettingsContext.js';

const defaults = {
  storeName: 'MySale Shop',
  currencyCode: '$',
  whatsappNumber: '',
  bannerUrl: '',
  productCardBackgroundImageUrl: '',
  navbarBackgroundImageUrl: '',
  buttonBackgroundImageUrl: '',
  storeLogoImageUrl: '',
  rewardsBalanceImageUrl: '',
  homeModelUrl: '',
  modelExposure: 0.75,
  modelToneMapping: 'aces',
  modelShadowIntensity: 0.8,
  modelShadowSoftness: 0.8,
};

export function StoreSettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaults);

  const refreshStoreSettings = useCallback(async () => {
    const { data, error } = await supabase
      .from('site_settings')
      .select(
        'store_name, whatsapp_number, currency_code, banner_url, product_card_background_image_url, navbar_background_image_url, button_background_image_url, store_logo_image_url, rewards_balance_image_url, home_model_url, model_exposure, model_tone_mapping, model_shadow_intensity, model_shadow_softness',
      )
      .eq('id', true)
      .single();

    if (error) throw error;

    setSettings({
      storeName: data.store_name?.trim() || defaults.storeName,
      currencyCode: data.currency_code?.trim() || defaults.currencyCode,
      whatsappNumber: data.whatsapp_number?.trim() || '',
      bannerUrl: data.banner_url?.trim() || '',
      productCardBackgroundImageUrl: data.product_card_background_image_url?.trim() || '',
      navbarBackgroundImageUrl: data.navbar_background_image_url?.trim() || '',
      buttonBackgroundImageUrl: data.button_background_image_url?.trim() || '',
      storeLogoImageUrl: data.store_logo_image_url?.trim() || '',
      rewardsBalanceImageUrl: data.rewards_balance_image_url?.trim() || '',
      homeModelUrl: data.home_model_url?.trim() || '',
      modelExposure: Number(data.model_exposure),
      modelToneMapping: data.model_tone_mapping,
      modelShadowIntensity: Number(data.model_shadow_intensity),
      modelShadowSoftness: Number(data.model_shadow_softness),
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      refreshStoreSettings().catch((error) => {
        console.error('No se pudo cargar la identidad de la tienda:', error.message);
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshStoreSettings]);

  return (
    <StoreSettingsContext.Provider value={{ ...settings, refreshStoreSettings }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}
