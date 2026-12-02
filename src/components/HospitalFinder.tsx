import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Search,
} from 'lucide-react';
import type {
  DistrictRecord,
  DivisionRecord,
  HospitalRecord,
  LocationAreaRecord,
  SupportedCountry,
  UILanguage,
} from '../types/healthcare';
import {
  calculateDistanceKm,
  filterHospitalsByCountryAndCriteria,
} from '../utils/healthcareLogic';

interface HospitalFinderProps {
  directoryHospitals: HospitalRecord[];
  divisions: DivisionRecord[];
  districts: DistrictRecord[];
  locations: LocationAreaRecord[];
  selectedCountry: SupportedCountry;
  onSelectCountry: (country: SupportedCountry) => void;
  uiLanguage: UILanguage;
}

const PRESET_CITIES: {
  label: string;
  labelBn: string;
  country: SupportedCountry;
  division: string;
  district: string;
  lat: number;
  lng: number;
}[] = [
  // Bangladesh Cities & Areas
  {
    label: 'Dhaka (Dhanmondi & Panthapath)',
    labelBn: 'ঢাকা (ধানমন্ডি ও পান্থপথ)',
    country: 'Bangladesh',
    division: 'Dhaka',
    district: 'Dhaka',
    lat: 23.7461,
    lng: 90.3742,
  },
  {
    label: 'Dhaka (Gulshan & Banani)',
    labelBn: 'ঢাকা (গুলশান ও বনানী)',
    country: 'Bangladesh',
    division: 'Dhaka',
    district: 'Dhaka',
    lat: 23.7925,
    lng: 90.4078,
  },
  {
    label: 'Dhaka (Uttara & Mirpur)',
    labelBn: 'ঢাকা (উত্তরা ও মিরপুর)',
    country: 'Bangladesh',
    division: 'Dhaka',
    district: 'Dhaka',
    lat: 23.8759,
    lng: 90.3795,
  },
  {
    label: 'Chattogram (Panchlaish & Agrabad)',
    labelBn: 'চট্টগ্রাম (পাঁচলাইশ ও আগ্রাবাদ)',
    country: 'Bangladesh',
    division: 'Chattogram',
    district: 'Chattogram',
    lat: 22.3596,
    lng: 91.8277,
  },
  {
    label: 'Sylhet (Zindabazar & Medical Road)',
    labelBn: 'সিলেট (জিন্দাবাজার ও মেডিকেল রোড)',
    country: 'Bangladesh',
    division: 'Sylhet',
    district: 'Sylhet',
    lat: 24.8949,
    lng: 91.8687,
  },
  {
    label: 'Rajshahi (Shaheb Bazar & Laxmipur)',
    labelBn: 'রাজশাহী (সাহেব বাজার ও লক্ষ্মীপুর)',
    country: 'Bangladesh',
    division: 'Rajshahi',
    district: 'Rajshahi',
    lat: 24.3636,
    lng: 88.6241,
  },
  {
    label: 'Khulna (Sonadanga & Boyra)',
    labelBn: 'খুলনা (সোনাডাঙ্গা ও বয়রা)',
    country: 'Bangladesh',
    division: 'Khulna',
    district: 'Khulna',
    lat: 22.8157,
    lng: 89.5468,
  },
  {
    label: 'Barishal (Sadar Road)',
    labelBn: 'বরিশাল (সদর রোড)',
    country: 'Bangladesh',
    division: 'Barishal',
    district: 'Barishal',
    lat: 22.701,
    lng: 90.3535,
  },
  {
    label: 'Rangpur (Dhap Medical More)',
    labelBn: 'রংপুর (ধাপ মেডিকেল মোড়)',
    country: 'Bangladesh',
    division: 'Rangpur',
    district: 'Rangpur',
    lat: 25.7558,
    lng: 89.2444,
  },
  {
    label: 'Mymensingh (Charpara Medical Area)',
    labelBn: 'ময়মনসিংহ (চরপাড়া মেডিকেল এলাকা)',
    country: 'Bangladesh',
    division: 'Mymensingh',
    district: 'Mymensingh',
    lat: 24.7471,
    lng: 90.4203,
  },
  // United States Cities
  {
    label: 'New York, NY (USA)',
    labelBn: 'নিউ ইয়র্ক, যুক্তরাষ্ট্র',
    country: 'United States',
    division: 'New York',
    district: 'New York City',
    lat: 40.7549,
    lng: -73.984,
  },
  {
    label: 'Boston, MA (USA)',
    labelBn: 'বোস্টন, যুক্তরাষ্ট্র',
    country: 'United States',
    division: 'Massachusetts',
    district: 'Boston Metro',
    lat: 42.3601,
    lng: -71.0589,
  },
  {
    label: 'San Francisco, CA (USA)',
    labelBn: 'সান ফ্রান্সিসকো, যুক্তরাষ্ট্র',
    country: 'United States',
    division: 'California',
    district: 'San Francisco Bay',
    lat: 37.7749,
    lng: -122.4194,
  },
  // Canada Cities
  {
    label: 'Toronto, ON (Canada)',
    labelBn: 'টরন্টো, কানাডা',
    country: 'Canada',
    division: 'Ontario',
    district: 'Greater Toronto',
    lat: 43.6596,
    lng: -79.3895,
  },
  {
    label: 'Vancouver, BC (Canada)',
    labelBn: 'ভ্যাঙ্কুভার, কানাডা',
    country: 'Canada',
    division: 'British Columbia',
    district: 'Metro Vancouver',
    lat: 49.2612,
    lng: -123.1235,
  },
];

// Inner sub-component that uses useMapsLibrary('places') inside <APIProvider>
const PlacesHospitalSearcher: React.FC<{
  searchTrigger: {
    query: string;
    center: { lat: number; lng: number };
    country: SupportedCountry;
  } | null;
  onPlacesFound: (places: HospitalRecord[]) => void;
  onSearchStateChange: (loading: boolean, error: string | null) => void;
}> = ({ searchTrigger, onPlacesFound, onSearchStateChange }) => {
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    if (!placesLib || !searchTrigger) return;
    let isCancelled = false;

    const runPlacesSearch = async () => {
      onSearchStateChange(true, null);
      try {
        const request = {
          textQuery: searchTrigger.query || `hospital medical center in ${searchTrigger.country}`,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'nationalPhoneNumber',
            'rating',
          ],
          locationBias: {
            center: searchTrigger.center,
            radius: 12000,
          },
          maxResultCount: 8,
        };

        const { places } = await placesLib.Place.searchByText(request);
        if (isCancelled) return;

        const mapped: HospitalRecord[] = (places || [])
          .filter((p: any) => p.location)
          .map((p: any, idx: number) => {
            const lat =
              typeof p.location?.lat === 'function'
                ? p.location.lat()
                : Number(p.location?.lat || searchTrigger.center.lat);
            const lng =
              typeof p.location?.lng === 'function'
                ? p.location.lng()
                : Number(p.location?.lng || searchTrigger.center.lng);
            return {
              id: p.id || `gmp-hosp-${idx}`,
              placeId: p.id,
              name: p.displayName || 'Hospital Facility',
              address: p.formattedAddress || 'Address available on Google Maps',
              phone: p.nationalPhoneNumber || 'See Google Maps Listing',
              emergencyAvailable: true,
              lat,
              lng,
              specialties: 'Verified Google Maps Healthcare Facility',
              country: searchTrigger.country,
              source: 'google_maps',
              rating: p.rating ? Number(p.rating) : undefined,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
          });

        onPlacesFound(mapped);
        onSearchStateChange(false, null);
      } catch (err) {
        if (isCancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('QuotaExceededError')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSearchStateChange(
          false,
          'Live Places search unavailable right now. Displaying directory hospital records.'
        );
      }
    };

    runPlacesSearch();
    return () => {
      isCancelled = true;
    };
  }, [placesLib, searchTrigger, onPlacesFound, onSearchStateChange]);

  return null;
};

export const HospitalFinder: React.FC<HospitalFinderProps> = ({
  directoryHospitals,
  divisions,
  districts,
  selectedCountry,
  onSelectCountry,
  uiLanguage,
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';
  const isBn = uiLanguage === 'bn';

  const defaultCityForCountry = useMemo(() => {
    return (
      PRESET_CITIES.find((c) => c.country === selectedCountry) || PRESET_CITIES[0]
    );
  }, [selectedCountry]);

  const [userCenter, setUserCenter] = useState<{ lat: number; lng: number }>({
    lat: defaultCityForCountry.lat,
    lng: defaultCityForCountry.lng,
  });
  const [locationLabel, setLocationLabel] = useState(defaultCityForCountry.label);
  const [manualQuery, setManualQuery] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('All');
  const [selectedDistrict, setSelectedDistrict] = useState('All');
  const [selectedArea, setSelectedArea] = useState('');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'verified' | 'pending' | 'demo'>('all');

  const [livePlaces, setLivePlaces] = useState<HospitalRecord[]>([]);
  const [selectedHospital, setSelectedHospital] = useState<HospitalRecord | null>(null);
  const [searchTrigger, setSearchTrigger] = useState<{
    query: string;
    center: { lat: number; lng: number };
    country: SupportedCountry;
  } | null>({
    query: `Hospital Emergency Medical Center in ${defaultCityForCountry.label}`,
    center: { lat: defaultCityForCountry.lat, lng: defaultCityForCountry.lng },
    country: selectedCountry,
  });
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Sync map center when active country changes
  useEffect(() => {
    const preset =
      PRESET_CITIES.find((c) => c.country === selectedCountry) || PRESET_CITIES[0];
    const nextCenter = { lat: preset.lat, lng: preset.lng };
    setUserCenter(nextCenter);
    setLocationLabel(isBn ? preset.labelBn : preset.label);
    setSelectedDivision('All');
    setSelectedDistrict('All');
    setSelectedArea('');
    setSelectedHospital(null);
    setSearchTrigger({
      query: `Hospital Emergency Center in ${preset.label}`,
      center: nextCenter,
      country: selectedCountry,
    });
  }, [selectedCountry, isBn]);

  const availableDivisions = useMemo(
    () => divisions.filter((d) => d.country === selectedCountry),
    [divisions, selectedCountry]
  );

  const availableDistricts = useMemo(
    () =>
      districts.filter(
        (d) =>
          d.country === selectedCountry &&
          (selectedDivision === 'All' || d.division === selectedDivision)
      ),
    [districts, selectedCountry, selectedDivision]
  );

  const countryPresetCities = useMemo(
    () => PRESET_CITIES.filter((c) => c.country === selectedCountry),
    [selectedCountry]
  );

  const handlePlacesFound = useCallback((places: HospitalRecord[]) => {
    setLivePlaces(places);
  }, []);

  const handleSearchStateChange = useCallback((loading: boolean, error: string | null) => {
    setIsSearchingPlaces(loading);
    if (error) setLocationNotice(error);
  }, []);

  // Explicitly request user permission before accessing device geolocation
  const handleRequestDeviceLocation = () => {
    setLocationNotice(null);
    if (!navigator.geolocation) {
      setLocationNotice(
        isBn
          ? 'আপনার ব্রাউজারে জিপিএস লোকেশন সমর্থিত নয়। নিচে শহর বা এলাকা নির্বাচন করুন।'
          : 'Device geolocation is not supported by your browser. Please use manual city/hospital search below.'
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCenter(coords);
        setLocationLabel(
          `GPS (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        );
        setSearchTrigger({
          query: manualQuery || `hospital emergency medical center ${selectedCountry}`,
          center: coords,
          country: selectedCountry,
        });
      },
      () => {
        setLocationNotice(
          isBn
            ? 'জিপিএস অনুমতি প্রদান করা হয়নি। নিচে বিভাগ, জেলা বা শহরের তালিকা ব্যবহার করুন।'
            : 'Location permission was denied or unavailable. Use manual location search or city presets below.'
        );
      },
      { timeout: 8000 }
    );
  };

  const handleManualSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const locSuffix = [
      selectedArea,
      selectedDistrict !== 'All' ? selectedDistrict : '',
      selectedDivision !== 'All' ? selectedDivision : '',
      selectedCountry,
    ]
      .filter(Boolean)
      .join(', ');
    setSearchTrigger({
      query: `${manualQuery.trim() || 'hospital emergency medical center'} in ${locSuffix}`,
      center: userCenter,
      country: selectedCountry,
    });
  };

  const filteredDirectoryHospitals = useMemo(() => {
    return filterHospitalsByCountryAndCriteria(directoryHospitals, {
      selectedCountry,
      globalSearch: false,
      searchQuery: manualQuery,
      division: selectedDivision,
      district: selectedDistrict,
      areaOrPostal: selectedArea,
      emergencyOnly,
    });
  }, [
    directoryHospitals,
    selectedCountry,
    manualQuery,
    selectedDivision,
    selectedDistrict,
    selectedArea,
    emergencyOnly,
  ]);

  const filteredLivePlaces = useMemo(() => {
    return livePlaces.filter((h) => {
      if (emergencyOnly && !h.emergencyAvailable) return false;
      const q = manualQuery.trim().toLowerCase();
      if (q && !`${h.name} ${h.address}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [livePlaces, emergencyOnly, manualQuery]);

  const categoryCounts = useMemo(() => {
    const allItems = [...filteredLivePlaces, ...filteredDirectoryHospitals];
    const verified = allItems.filter(
      (h) => h.source === 'google_maps' || h.source === 'admin_verified'
    ).length;
    const pending = allItems.filter((h) => h.source === 'pending_verification').length;
    const demo = allItems.filter(
      (h) => h.source === 'directory_demo' || !h.source
    ).length;
    return {
      all: allItems.length,
      verified,
      pending,
      demo,
    };
  }, [filteredLivePlaces, filteredDirectoryHospitals]);

  const combinedHospitals = useMemo(() => {
    const all = [...filteredLivePlaces, ...filteredDirectoryHospitals].map((h) => ({
      ...h,
      distanceKm: calculateDistanceKm(userCenter.lat, userCenter.lng, h.lat, h.lng),
    }));

    const filtered = all.filter((h) => {
      if (sourceFilter === 'verified') {
        return h.source === 'google_maps' || h.source === 'admin_verified';
      }
      if (sourceFilter === 'pending') {
        return h.source === 'pending_verification';
      }
      if (sourceFilter === 'demo') {
        return h.source === 'directory_demo' || !h.source;
      }
      return true;
    });

    return filtered.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }, [filteredLivePlaces, filteredDirectoryHospitals, userCenter, sourceFilter]);

  const getHospitalSourceLabel = (source: HospitalRecord['source']) => {
    if (source === 'google_maps' || source === 'admin_verified') {
      return isBn
        ? 'যাচাইকৃত হাসপাতাল (গুগল ম্যাপস / অ্যাডমিন যাচাইকৃত)'
        : 'Verified Hospital (Google Maps / Admin Approved)';
    }
    if (source === 'pending_verification') {
      return isBn
        ? 'যাচাইকরণ অপেক্ষমাণ (Pending Verification)'
        : 'Pending Verification — Under Admin Review';
    }
    return isBn
      ? 'কাল্পনিক ডেমো হাসপাতাল — বাস্তব যাচাইকৃত প্রতিষ্ঠান নয়'
      : 'Demo Hospital Record — Not a Verified Real Facility';
  };

  const getDirectionsUrl = (hosp: HospitalRecord) => {
    const dest = encodeURIComponent(`${hosp.name}, ${hosp.address}`);
    const placeParam = hosp.placeId
      ? `&destination_place_id=${encodeURIComponent(hosp.placeId)}`
      : '';
    return `https://www.google.com/maps/dir/?api=1&origin=${userCenter.lat},${userCenter.lng}&destination=${dest}${placeParam}`;
  };

  return (
    <div className="space-y-6">
      {/* Header & Multi-Country / Bangladesh Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1769AA] mb-1">
              <Globe className="w-3.5 h-3.5" />
              <span>
                {selectedCountry === 'Bangladesh'
                  ? isBn
                    ? 'বাংলাদেশ হাসপাতাল ও জরুরি চিকিৎসা কেন্দ্র ডিরেক্টরি (ঢাকা, চট্টগ্রাম, সিলেট, রাজশাহী, খুলনা, বরিশাল, রংপুর, ময়মনসিংহ)'
                    : 'Bangladesh Hospital & Emergency Directory (All 8 Divisions)'
                  : `${selectedCountry} Hospital & Emergency Facility Directory`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {isBn
                ? 'নিকটস্থ হাসপাতাল ও জরুরি চিকিৎসা কেন্দ্র খুঁজুন'
                : 'Nearby Hospital & Emergency Facility Finder'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {isBn
                ? 'যাচাইকৃত হাসপাতাল, যাচাইকরণ অপেক্ষমাণ এবং ডেমো ডিরেক্টরি রেকর্ড সম্পূর্ণ আলাদাভাবে চিহ্নিত করা হয়েছে।'
                : 'Powered by Google Maps Platform. Verified hospitals, pending verification submissions, and fictional demo hospital records are strictly separated.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRequestDeviceLocation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#16A6A1] hover:bg-[#128a86] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? 'আমার জিপিএস লোকেশন ব্যবহার করুন (অনুমতি নিন)'
                  : 'Use My GPS Location (Ask Permission)'}
              </span>
            </button>
          </div>
        </div>

        {/* Cascading Country, Division, District & City Presets */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="hosp-country-select"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {isBn ? '১. দেশ (Country)' : '1. Country'}
            </label>
            <select
              id="hosp-country-select"
              value={selectedCountry}
              onChange={(e) => onSelectCountry(e.target.value as SupportedCountry)}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="Bangladesh">
                {isBn ? 'বাংলাদেশ (Bangladesh)' : 'Bangladesh'}
              </option>
              <option value="United States">
                {isBn ? 'যুক্তরাষ্ট্র (United States)' : 'United States'}
              </option>
              <option value="Canada">
                {isBn ? 'কানাডা (Canada)' : 'Canada'}
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="hosp-division-select"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {selectedCountry === 'Bangladesh'
                ? isBn
                  ? '২. বিভাগ (Division)'
                  : '2. Division (Bangladesh)'
                : isBn
                  ? '২. স্টেট / প্রদেশ'
                  : '2. State / Province'}
            </label>
            <select
              id="hosp-division-select"
              value={selectedDivision}
              onChange={(e) => {
                const divVal = e.target.value;
                setSelectedDivision(divVal);
                setSelectedDistrict('All');
                const matchedCity = PRESET_CITIES.find(
                  (c) => c.country === selectedCountry && c.division === divVal
                );
                if (matchedCity) {
                  const nextCenter = { lat: matchedCity.lat, lng: matchedCity.lng };
                  setUserCenter(nextCenter);
                  setLocationLabel(isBn ? matchedCity.labelBn : matchedCity.label);
                  setSearchTrigger({
                    query: `Hospital Medical Center in ${matchedCity.label}`,
                    center: nextCenter,
                    country: selectedCountry,
                  });
                }
              }}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">
                {isBn ? 'সব বিভাগ (All Divisions)' : 'All Divisions / States'}
              </option>
              {availableDivisions.map((d) => (
                <option key={d.id} value={d.name}>
                  {isBn && d.nameBn ? `${d.nameBn} (${d.name})` : d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="hosp-district-select"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {isBn ? '৩. জেলা / শহর (District)' : '3. District / Metro'}
            </label>
            <select
              id="hosp-district-select"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">{isBn ? 'সব জেলা' : 'All Districts'}</option>
              {availableDistricts.map((dist) => (
                <option key={dist.id} value={dist.name}>
                  {isBn && dist.nameBn ? `${dist.nameBn} (${dist.name})` : dist.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="hosp-city-preset"
              className="block text-[11px] font-semibold text-slate-600 mb-1"
            >
              {isBn ? '৪. ম্যাপ সেন্টার (দ্রুত নির্বাচন)' : '4. Map Center Quick Preset'}
            </label>
            <select
              id="hosp-city-preset"
              aria-label="Select city center fallback"
              onChange={(e) => {
                const city = countryPresetCities.find((c) => c.label === e.target.value);
                if (city) {
                  const newCenter = { lat: city.lat, lng: city.lng };
                  setUserCenter(newCenter);
                  setLocationLabel(isBn ? city.labelBn : city.label);
                  setSearchTrigger({
                    query: `Hospital Medical Center in ${city.label}`,
                    center: newCenter,
                    country: selectedCountry,
                  });
                }
              }}
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
            >
              {countryPresetCities.map((c) => (
                <option key={c.label} value={c.label}>
                  {isBn ? c.labelBn : c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Manual Search + Area Filter + Search Button */}
        <form
          onSubmit={handleManualSearchSubmit}
          className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder={
                selectedCountry === 'Bangladesh'
                  ? isBn
                    ? 'হাসপাতালের নাম, কার্ডিয়াক, জরুরি বিভাগ বা এলাকা লিখুন...'
                    : 'Search Bangladesh hospitals, cardiac, ICU, Dhanmondi, Gulshan...'
                  : 'Search hospitals, trauma centers, or specialty...'
              }
              aria-label="Manual hospital or location search"
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="md:col-span-4">
            <input
              type="text"
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              placeholder={
                selectedCountry === 'Bangladesh'
                  ? isBn
                    ? 'এলাকা বা পোস্টাল কোড (ধানমন্ডি, গুলশান, ১২০৯)...'
                    : 'Area / Postal Code (Dhanmondi, Gulshan, 1209)...'
                  : 'Filter by area or postal code...'
              }
              aria-label="Filter hospital by area or postal code"
              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={isSearchingPlaces}
              className="w-full py-2 px-4 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {isSearchingPlaces ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isBn ? 'ম্যাপে খোঁজা হচ্ছে...' : 'Searching Maps...'}</span>
                </>
              ) : (
                <>
                  <Compass className="w-4 h-4" />
                  <span>{isBn ? 'গুগল ম্যাপে খুঁজুন' : 'Search Hospitals'}</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Source Filter Segmented Control + Emergency Toggle + Active Center Info */}
        <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#1769AA]" />
              <span>{isBn ? 'ম্যাপ কেন্দ্র:' : 'Active Reference Point:'}</span>
              <strong className="text-slate-900 font-mono-tabular">{locationLabel}</strong>
            </span>

            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
              <input
                type="checkbox"
                checked={emergencyOnly}
                onChange={(e) => setEmergencyOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#1769AA]"
              />
              <span>{isBn ? 'শুধুমাত্র ২৪/৭ জরুরি বিভাগ' : '24/7 Emergency Only'}</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              {
                id: 'all',
                label: isBn
                  ? `সব (${categoryCounts.all})`
                  : `All (${categoryCounts.all})`,
              },
              {
                id: 'verified',
                label: isBn
                  ? `যাচাইকৃত হাসপাতাল (${categoryCounts.verified})`
                  : `Verified Hospitals (${categoryCounts.verified})`,
              },
              {
                id: 'pending',
                label: isBn
                  ? `যাচাইকরণ অপেক্ষমাণ (${categoryCounts.pending})`
                  : `Pending Verification (${categoryCounts.pending})`,
              },
              {
                id: 'demo',
                label: isBn
                  ? `ডেমো হাসপাতাল (${categoryCounts.demo})`
                  : `Demo Hospitals (${categoryCounts.demo})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id as any)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sourceFilter === tab.id
                    ? 'bg-white text-[#1769AA] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {locationNotice && (
          <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {locationNotice}
          </p>
        )}
      </div>

      {/* Split Layout: Interactive Google Map (7 cols) + Hospital Listings (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Map Container with explicit height */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between text-xs bg-[#F8FBFE]">
            <span className="font-semibold text-slate-800">
              {isBn
                ? `ইন্টারঅ্যাক্টিভ গুগল ম্যাপস (${selectedCountry === 'Bangladesh' ? 'বাংলাদেশ' : selectedCountry})`
                : `Interactive Google Maps Hospital View (${selectedCountry})`}
            </span>
            <span className="text-slate-500">
              {isBn
                ? 'নীল পিন: যাচাইকৃত · অ্যাম্বার: অপেক্ষমাণ · টিল: ডেমো'
                : 'Blue Pin: Verified · Amber: Pending · Teal: Demo'}
            </span>
          </div>

          <div className="w-full h-[480px] relative">
            {apiKey ? (
              <APIProvider apiKey={apiKey} libraries={['places', 'marker']}>
                <PlacesHospitalSearcher
                  searchTrigger={searchTrigger}
                  onPlacesFound={handlePlacesFound}
                  onSearchStateChange={handleSearchStateChange}
                />
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  center={userCenter}
                  defaultZoom={12}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  className="w-full h-full"
                >
                  {/* User Reference Point Marker */}
                  <AdvancedMarker position={userCenter} title="Your Reference Location">
                    <Pin background="#0F172A" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                  </AdvancedMarker>

                  {/* Hospital Markers */}
                  {combinedHospitals.map((hosp) => (
                    <AdvancedMarker
                      key={hosp.id}
                      position={{ lat: hosp.lat, lng: hosp.lng }}
                      title={hosp.name}
                      onClick={() => setSelectedHospital(hosp)}
                    >
                      <Pin
                        background={
                          hosp.source === 'google_maps' || hosp.source === 'admin_verified'
                            ? '#1769AA'
                            : hosp.source === 'pending_verification'
                              ? '#D97706'
                              : '#16A6A1'
                        }
                        borderColor="#0F172A"
                        glyphColor="#FFFFFF"
                      />
                    </AdvancedMarker>
                  ))}

                  {selectedHospital && (
                    <InfoWindow
                      position={{ lat: selectedHospital.lat, lng: selectedHospital.lng }}
                      onCloseClick={() => setSelectedHospital(null)}
                    >
                      <div className="p-1 max-w-xs text-xs text-slate-800">
                        <p className="font-bold text-slate-900">{selectedHospital.name}</p>
                        <p className="text-[11px] text-[#1769AA] font-semibold mt-0.5">
                          {getHospitalSourceLabel(selectedHospital.source)}
                        </p>
                        <p className="mt-1 text-slate-600">{selectedHospital.address}</p>
                        <p className="mt-1 font-mono-tabular text-slate-700">
                          {selectedHospital.distanceKm} km · {selectedHospital.phone}
                        </p>
                        <a
                          href={getDirectionsUrl(selectedHospital)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-[#1769AA] font-semibold hover:underline"
                        >
                          <span>
                            {isBn ? 'গুগল ম্যাপে দিকনির্দেশনা দেখুন' : 'Open Directions in Google Maps'}
                          </span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
                <MapPin className="w-8 h-8 text-[#1769AA] mb-2" />
                <p className="text-sm font-semibold text-slate-800">
                  Google Maps API Key Not Detected
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  Browse the hospital listings on the right and click &ldquo;Directions&rdquo; to
                  launch turn-by-turn navigation.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Hospital Directory & Live Places Results */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col max-h-[530px] overflow-y-auto">
          <h2 className="text-base font-bold text-slate-900 mb-1">
            {isBn
              ? `হাসপাতাল তালিকা (${combinedHospitals.length})`
              : `Hospital Listings (${combinedHospitals.length})`}
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            {isBn
              ? `${locationLabel} থেকে দূরত্ব অনুযায়ী সাজানো`
              : `Sorted by distance from ${locationLabel}`}
          </p>

          <div className="divide-y divide-slate-200">
            {combinedHospitals.map((hosp) => (
              <div key={hosp.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                {/* Unboxed metadata distinguishing Verified vs Pending vs Demo Data */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span
                    className={
                      hosp.source === 'google_maps' || hosp.source === 'admin_verified'
                        ? 'font-semibold text-emerald-700'
                        : hosp.source === 'pending_verification'
                          ? 'font-semibold text-amber-700'
                          : 'font-semibold text-slate-700'
                    }
                  >
                    {getHospitalSourceLabel(hosp.source)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-semibold text-slate-800">
                    {hosp.distanceKm} km
                  </span>
                  {hosp.division && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {hosp.area ? `${hosp.area}, ` : ''}
                        {hosp.district || hosp.division}
                      </span>
                    </>
                  )}
                  {hosp.rating && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">★ {hosp.rating}/5</span>
                    </>
                  )}
                </div>

                <h3 className="text-sm font-bold text-slate-900">{hosp.name}</h3>
                <p className="text-xs text-slate-600">{hosp.address}</p>
                {hosp.specialties && (
                  <p className="text-[11px] text-slate-500">
                    {isBn ? 'বিভাগসমূহ:' : 'Departments & Specialties:'} {hosp.specialties}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-xs text-slate-600 font-mono-tabular">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {hosp.phone}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedHospital(hosp);
                        setUserCenter({ lat: hosp.lat, lng: hosp.lng });
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                    >
                      {isBn ? 'ম্যাপে দেখুন' : 'Focus on Map'}
                    </button>
                    <a
                      href={getDirectionsUrl(hosp)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12558a] rounded-md whitespace-nowrap"
                    >
                      <span>{isBn ? 'দিকনির্দেশনা' : 'Directions'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
