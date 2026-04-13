import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Avatar from '../../components/ui/Avatar';
import { api } from '../../api/client';
import { getMyProfile, updateIndividualProfile, updateCompanyProfile, updateVendorProfile } from '../../api/endpoints/profile';
import { useAuthStore } from '../../stores/authStore';
import type { User, VendorType } from '../../types/models';

import {
  ORGANIZATION_COMPANY_TYPES,
  INDIVIDUAL_GENRES,
  INDIVIDUAL_SKILL_ROLES,
  VENDOR_CATEGORY_OPTIONS,
  VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE,
  BACKEND_VENDOR_TYPE_TO_DEFAULT_CATEGORY,
  normalizeSkill,
  getSkillDisplay,
} from '../../constants/roles';

export default function ProfileEditScreen({ navigation }: any) {
  const authUser = useAuthStore((s) => s.user);
  const role = authUser?.role;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Individual fields
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [showSkillsPicker, setShowSkillsPicker] = useState(false);
  const [locationCity, setLocationCity] = useState('');
  const [locationState, setLocationState] = useState('');
  const [dailyBudget, setDailyBudget] = useState('');
  const [imdbUrl, setImdbUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [twitterUrl, setTwitterUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [bankName, setBankName] = useState('');

  // Company / Vendor fields
  const [companyName, setCompanyName] = useState('');
  const [companyType, setCompanyType] = useState('');
  const [showCompanyTypePicker, setShowCompanyTypePicker] = useState(false);
  const [vendorType, setVendorType] = useState('');
  const [vendorCategory, setVendorCategory] = useState('');
  const [showVendorTypePicker, setShowVendorTypePicker] = useState(false);
  const [address, setAddress] = useState('');
  const [website, setWebsite] = useState('');
  const [aboutUs, setAboutUs] = useState('');

  // Tax & bank details for Company/Vendor
  const [gstNumber, setGstNumber] = useState('');
  const [isGstVerified, setIsGstVerified] = useState(false);
  const [panNumberComp, setPanNumberComp] = useState('');
  const [bankAccountNameComp, setBankAccountNameComp] = useState('');
  const [bankAccountNumberComp, setBankAccountNumberComp] = useState('');
  const [ifscCodeComp, setIfscCodeComp] = useState('');
  const [bankNameComp, setBankNameComp] = useState('');

  // Social links for Company/Vendor
  const [linkedinUrlComp, setLinkedinUrlComp] = useState('');
  const [twitterUrlComp, setTwitterUrlComp] = useState('');
  const [youtubeUrlComp, setYoutubeUrlComp] = useState('');
  const [vimeoUrl, setVimeoUrl] = useState('');
  const [imdbUrlComp, setImdbUrlComp] = useState('');

  // Change password fields (Company/Vendor)
  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState<{ cur: boolean; new: boolean; conf: boolean }>({ cur: false, new: false, conf: false });

  const [avatarUri, setAvatarUri] = useState<string | undefined>(undefined);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMyProfile() as any;

      if (role === 'individual' && data.individualProfile) {
        const p = data.individualProfile;
        setDisplayName(p.displayName ?? '');
        setBio(p.bio ?? '');
        setAboutMe(p.aboutMe ?? '');
        setSelectedSkills((p.skills ?? []).map(normalizeSkill));
        setSelectedGenres(p.genres ?? []);
        setLocationCity(p.locationCity ?? '');
        setLocationState(p.locationState ?? '');
        setAddress(p.address ?? '');
        setDailyBudget(p.dailyBudget ? String(p.dailyBudget / 100) : '');
        setImdbUrl(p.imdbUrl ?? '');
        setInstagramUrl(p.instagramUrl ?? '');
        setLinkedinUrl(p.linkedinUrl ?? '');
        setTwitterUrl(p.twitterUrl ?? '');
        setYoutubeUrl(p.youtubeUrl ?? '');
        setPanNumber(p.panNumber ?? '');
        setGstNumber(p.gstNumber ?? '');
        setBankAccountName(p.bankAccountName ?? '');
        setBankAccountNumber(p.bankAccountNumber ?? '');
        setIfscCode(p.ifscCode ?? '');
        setBankName(p.bankName ?? '');
        setAvatarUri(p.avatarKey ?? undefined);
      } else if (role === 'company' && data.companyProfile) {
        const p = data.companyProfile;
        setCompanyName(p.companyName ?? '');
        setCompanyType(p.companyType ?? '');
        setLocationCity(p.locationCity ?? '');
        setLocationState(p.locationState ?? '');
        setAddress(p.address ?? '');
        setWebsite(p.website ?? '');
        setInstagramUrl(p.instagramUrl ?? '');
        setLinkedinUrlComp(p.linkedinUrl ?? '');
        setTwitterUrlComp(p.twitterUrl ?? '');
        setYoutubeUrlComp(p.youtubeUrl ?? '');
        setBio(p.bio ?? '');
        setAboutUs(p.aboutUs ?? '');
        setPanNumberComp(p.panNumber ?? '');
        setBankAccountNameComp(p.bankAccountName ?? '');
        setBankAccountNumberComp(p.bankAccountNumber ?? '');
        setIfscCodeComp(p.ifscCode ?? '');
        setBankNameComp(p.bankName ?? '');
        setGstNumber(p.gstNumber ?? '');
        setIsGstVerified(!!p.isGstVerified);
        setVimeoUrl(p.vimeoUrl ?? '');
        setImdbUrlComp(p.imdbUrl ?? '');
        setAvatarUri(p.logoKey ?? undefined);
      } else if (role === 'vendor' && data.vendorProfile) {
        const p = data.vendorProfile;
        setCompanyName(p.companyName ?? '');
        setVendorType(p.vendorType ?? '');
        const backendVendorType = (p.vendorType ?? 'equipment') as VendorType;
        setVendorCategory(BACKEND_VENDOR_TYPE_TO_DEFAULT_CATEGORY[backendVendorType] ?? '');
        setLocationCity(p.locationCity ?? '');
        setLocationState(p.locationState ?? '');
        setAddress(p.address ?? '');
        setWebsite(p.website ?? '');
        setInstagramUrl(p.instagramUrl ?? '');
        setLinkedinUrlComp(p.linkedinUrl ?? '');
        setTwitterUrlComp(p.twitterUrl ?? '');
        setYoutubeUrlComp(p.youtubeUrl ?? '');
        setBio(p.bio ?? '');
        setAboutUs(p.aboutUs ?? '');
        setPanNumberComp(p.panNumber ?? '');
        setBankAccountNameComp(p.bankAccountName ?? '');
        setBankAccountNumberComp(p.bankAccountNumber ?? '');
        setIfscCodeComp(p.ifscCode ?? '');
        setBankNameComp(p.bankName ?? '');
        setGstNumber(p.gstNumber ?? '');
        setIsGstVerified(!!p.isGstVerified);
        setVimeoUrl(p.vimeoUrl ?? '');
        setImdbUrlComp(p.imdbUrl ?? '');
        setAvatarUri(p.logoKey ?? undefined);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (role === 'individual') {
        await api.patch('/profile/individual', {
          displayName: displayName.trim(),
          bio: bio.trim() || null,
          aboutMe: aboutMe.trim() || null,
          skills: selectedSkills,
          genres: selectedGenres.length ? selectedGenres : null,
          address: address.trim() || null,
          locationCity: locationCity.trim() || null,
          locationState: locationState.trim() || null,
          dailyBudget: dailyBudget ? Math.round(parseFloat(dailyBudget) * 100) : null,
          imdbUrl: imdbUrl.trim() || null,
          instagramUrl: instagramUrl.trim() || null,
          linkedinUrl: linkedinUrl.trim() || null,
          twitterUrl: twitterUrl.trim() || null,
          youtubeUrl: youtubeUrl.trim() || null,
          panNumber: panNumber.trim() || null,
          gstNumber: gstNumber.trim() || null,
          bankAccountName: bankAccountName.trim() || null,
          bankAccountNumber: bankAccountNumber.trim() || null,
          ifscCode: ifscCode.trim() || null,
          bankName: bankName.trim() || null,
        });
      } else if (role === 'company') {
        await api.patch('/profile/company', {
          companyName: companyName.trim(),
          companyType: companyType || null,
          locationCity: locationCity.trim() || null,
          locationState: locationState.trim() || null,
          address: address.trim() || null,
          website: website.trim() || null,
          instagramUrl: instagramUrl.trim() || null,
          linkedinUrl: linkedinUrlComp.trim() || null,
          twitterUrl: twitterUrlComp.trim() || null,
          youtubeUrl: youtubeUrlComp.trim() || null,
          vimeoUrl: vimeoUrl.trim() || null,
          imdbUrl: imdbUrlComp.trim() || null,
          bio: bio.trim() || null,
          aboutUs: aboutUs.trim() || null,
          panNumber: panNumberComp.trim() || null,
          bankAccountName: bankAccountNameComp.trim() || null,
          bankAccountNumber: bankAccountNumberComp.trim() || null,
          ifscCode: ifscCodeComp.trim() || null,
          bankName: bankNameComp.trim() || null,
        });
      } else if (role === 'vendor') {
        await api.patch('/profile/vendor', {
          companyName: companyName.trim(),
          vendorType: vendorType || null,
          locationCity: locationCity.trim() || null,
          locationState: locationState.trim() || null,
          address: address.trim() || null,
          website: website.trim() || null,
          instagramUrl: instagramUrl.trim() || null,
          linkedinUrl: linkedinUrlComp.trim() || null,
          twitterUrl: twitterUrlComp.trim() || null,
          youtubeUrl: youtubeUrlComp.trim() || null,
          vimeoUrl: vimeoUrl.trim() || null,
          imdbUrl: imdbUrlComp.trim() || null,
          bio: bio.trim() || null,
          aboutUs: aboutUs.trim() || null,
          panNumber: panNumberComp.trim() || null,
          bankAccountName: bankAccountNameComp.trim() || null,
          bankAccountNumber: bankAccountNumberComp.trim() || null,
          ifscCode: ifscCodeComp.trim() || null,
          bankName: bankNameComp.trim() || null,
        });
      }

      Alert.alert('Success', 'Profile updated successfully', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Error', 'All password fields are required');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters');
      return;
    }

    try {
      await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      Alert.alert('Success', 'Password updated successfully', [
        { text: 'OK', onPress: () => setShowPasswordSection(false) },
      ]);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to update password');
    }
  };

  const handlePickImage = async () => {
    try {
      const ImagePicker = require('expo-image-picker');
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Error', 'Image picker not available');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar / Logo */}
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={handlePickImage}>
            <Avatar
              src={avatarUri}
              name={role === 'individual' ? displayName : companyName}
              size="lg"
              style={styles.avatar}
            />
            <View style={styles.cameraIcon}>
              <Ionicons name="camera" size={16} color={Colors.surface} />
            </View>
          </TouchableOpacity>
          <Text style={styles.changePhotoText}>Tap to change photo</Text>
        </View>

        {/* Individual Form */}
        {role === 'individual' && (
          <>
            {/* Read-only Email and Phone */}
            <View style={styles.readOnlyField}>
              <Text style={styles.readOnlyLabel}>Email</Text>
              <View style={styles.readOnlyValueContainer}>
                <Ionicons name="mail-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.readOnlyValue}>{authUser?.email || '—'}</Text>
              </View>
            </View>
            <View style={styles.readOnlyField}>
              <Text style={styles.readOnlyLabel}>Phone</Text>
              <View style={styles.readOnlyValueContainer}>
                <Ionicons name="call-outline" size={18} color={Colors.textTertiary} />
                <Text style={styles.readOnlyValue}>{authUser?.phone || '—'}</Text>
              </View>
            </View>

            <Input
              label="Display Name"
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your name"
            />
            <Input
              label="Bio"
              value={bio}
              onChangeText={setBio}
              placeholder="Short bio"
              multiline
            />
            <Input
              label="About Me"
              value={aboutMe}
              onChangeText={setAboutMe}
              placeholder="Tell us about yourself"
              multiline
            />
            {/* Skills picker (multi-select) */}
            <View style={styles.pickerContainer}>
              <Text style={styles.pickerLabel}>Skills</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setShowSkillsPicker(!showSkillsPicker)}
              >
                <Text
                  style={[
                    styles.pickerText,
                    selectedSkills.length ? undefined : styles.pickerPlaceholder,
                  ]}
                >
                  {selectedSkills.length
                    ? `${selectedSkills.length} selected`
                    : 'Select skills'}
                </Text>
                <Ionicons
                  name={showSkillsPicker ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={Colors.textTertiary}
                />
              </TouchableOpacity>

              {showSkillsPicker && (
                <View style={styles.pickerDropdown}>
                  <ScrollView
                    nestedScrollEnabled
                    style={styles.pickerScroll}
                    showsVerticalScrollIndicator={false}
                  >
                    {INDIVIDUAL_SKILL_ROLES.map((opt) => {
                      const n = normalizeSkill(opt);
                      const active = selectedSkills.includes(n);
                      return (
                        <TouchableOpacity
                          key={opt}
                          style={[
                            styles.pickerOptionBtn,
                            active && styles.pickerOptionSelected,
                          ]}
                          onPress={() => {
                            setSelectedSkills((prev) =>
                              prev.includes(n)
                                ? prev.filter((x) => x !== n)
                                : [...prev, n],
                            );
                          }}
                        >
                          <Text
                            style={[
                              styles.pickerOption,
                              active && styles.pickerOptionTextActive,
                            ]}
                          >
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {selectedSkills.length > 0 && (
                <View style={styles.skillsChipsRow}>
                  {selectedSkills.slice(0, 12).map((n) => (
                    <View key={n} style={styles.skillChip}>
                      <Text style={styles.skillChipText}>{getSkillDisplay(n)}</Text>
                    </View>
                  ))}
                  {selectedSkills.length > 12 && (
                    <Text style={styles.moreSkillsText}>+{selectedSkills.length - 12}</Text>
                  )}
                </View>
              )}
            </View>

            {/* Genres (visible chips like web UI) */}
            <View style={styles.pickerContainer}>
              <Text style={styles.pickerLabel}>Genres</Text>
              <ScrollView
                horizontal={false}
                style={styles.genresContainer}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
              >
                <View style={styles.genresWrap}>
                  {INDIVIDUAL_GENRES.map((g) => {
                    const active = selectedGenres.includes(g);
                    return (
                      <TouchableOpacity
                        key={g}
                        style={[
                          styles.genreChip,
                          active && styles.genreChipActive,
                        ]}
                        onPress={() => {
                          setSelectedGenres((prev) =>
                            prev.includes(g)
                              ? prev.filter((x) => x !== g)
                              : [...prev, g],
                          );
                        }}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.genreChipText,
                            active && styles.genreChipTextActive,
                          ]}
                        >
                          {g}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            <View style={styles.row}>
              <View style={styles.half}>
                <Input
                  label="City"
                  value={locationCity}
                  onChangeText={setLocationCity}
                  placeholder="Mumbai"
                />
              </View>
              <View style={styles.gap} />
              <View style={styles.half}>
                <Input
                  label="State"
                  value={locationState}
                  onChangeText={setLocationState}
                  placeholder="Maharashtra"
                />
              </View>
            </View>

            <Input
              label="Address"
              value={address}
              onChangeText={setAddress}
              placeholder="Office/Mailing address"
              multiline
            />

            <View style={styles.row}>
              <View style={styles.half}>
                <Input
                  label="Daily Budget (INR)"
                  value={dailyBudget}
                  onChangeText={setDailyBudget}
                  keyboardType="numeric"
                  placeholder="5000"
                />
              </View>
            </View>

            <Input
              label="IMDb URL"
              value={imdbUrl}
              onChangeText={setImdbUrl}
              placeholder="https://www.imdb.com/name/..."
              keyboardType="url"
            />
            <Input
              label="Instagram URL"
              value={instagramUrl}
              onChangeText={setInstagramUrl}
              placeholder="https://instagram.com/..."
              keyboardType="url"
            />
            <Input
              label="LinkedIn URL"
              value={linkedinUrl}
              onChangeText={setLinkedinUrl}
              placeholder="https://linkedin.com/in/..."
              keyboardType="url"
            />
            <Input
              label="Twitter URL"
              value={twitterUrl}
              onChangeText={setTwitterUrl}
              placeholder="https://twitter.com/..."
              keyboardType="url"
            />
            <Input
              label="YouTube URL"
              value={youtubeUrl}
              onChangeText={setYoutubeUrl}
              placeholder="https://youtube.com/..."
              keyboardType="url"
            />

            {/* PAN, GST & Bank Details */}
            <Card style={styles.bankCard}>
              <View style={styles.bankCardHeader}>
                <Ionicons name="card-outline" size={20} color={Colors.primary} />
                <Text style={styles.bankCardTitle}>Invoice & Payment Details</Text>
              </View>
              <Input
                label="PAN Number"
                value={panNumber}
                onChangeText={(t) => setPanNumber(t.toUpperCase())}
                placeholder="AAAAA1234A"
                maxLength={10}
              />
              <Input
                label="GST Number (Optional)"
                value={gstNumber}
                onChangeText={(t) => setGstNumber(t.toUpperCase())}
                placeholder="e.g. 27ABCDE1234F1Z5"
                maxLength={15}
              />
              <Text style={styles.helpText}>15-character GSTIN — leave blank if not registered</Text>
              <Input
                label="Bank Name"
                value={bankName}
                onChangeText={setBankName}
                placeholder="e.g. State Bank of India"
              />
              <Input
                label="Account Name"
                value={bankAccountName}
                onChangeText={setBankAccountName}
                placeholder="Account holder name"
              />
              <Input
                label="Account Number"
                value={bankAccountNumber}
                onChangeText={setBankAccountNumber}
                placeholder="Account number"
                keyboardType="numeric"
              />
              <Input
                label="IFSC Code"
                value={ifscCode}
                onChangeText={(t) => setIfscCode(t.toUpperCase())}
                placeholder="e.g. SBIN0001234"
                maxLength={11}
              />
            </Card>
          </>
        )}

        {/* Company Form */}
        {role === 'company' && (
          <>
            <Input
              label="Company Name"
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="Your company name"
            />

            <Input
              label="Email (read-only)"
              value={authUser?.email ?? ''}
              onChangeText={() => {}}
              editable={false}
            />

            <Input
              label="Phone (read-only)"
              value={authUser?.phone ?? ''}
              onChangeText={() => {}}
              editable={false}
              keyboardType="phone-pad"
            />

            {/* Company Type Picker */}
            <View style={styles.pickerContainer}>
              <Text style={styles.pickerLabel}>Company Type</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setShowCompanyTypePicker(!showCompanyTypePicker)}
              >
                <Text
                  style={[
                    styles.pickerText,
                    !companyType && styles.pickerPlaceholder,
                  ]}
                >
                  {companyType || 'Select type'}
                </Text>
                <Ionicons
                  name={showCompanyTypePicker ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={Colors.textTertiary}
                />
              </TouchableOpacity>
              {showCompanyTypePicker && (
                <View style={styles.pickerDropdown}>
                  <ScrollView
                    nestedScrollEnabled
                    style={styles.pickerScroll}
                    showsVerticalScrollIndicator={true}
                    keyboardShouldPersistTaps="handled"
                  >
                    {ORGANIZATION_COMPANY_TYPES.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        style={[
                          styles.pickerOptionBtn,
                          opt === companyType && styles.pickerOptionSelected,
                        ]}
                        onPress={() => {
                          setCompanyType(opt);
                          setShowCompanyTypePicker(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.pickerOption,
                            opt === companyType && styles.pickerOptionTextActive,
                          ]}
                        >
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            <View style={styles.row}>
              <View style={styles.half}>
                <Input
                  label="City"
                  value={locationCity}
                  onChangeText={setLocationCity}
                  placeholder="Mumbai"
                />
              </View>
              <View style={styles.gap} />
              <View style={styles.half}>
                <Input
                  label="State"
                  value={locationState}
                  onChangeText={setLocationState}
                  placeholder="Maharashtra"
                />
              </View>
            </View>

            <Input
              label="Address"
              value={address}
              onChangeText={setAddress}
              placeholder="Office address"
              multiline
            />
            <Input
              label="Website"
              value={website}
              onChangeText={setWebsite}
              placeholder="https://example.com"
              keyboardType="url"
            />
            <Input
              label="Instagram URL"
              value={instagramUrl}
              onChangeText={setInstagramUrl}
              placeholder="https://instagram.com/..."
              keyboardType="url"
            />
            <Input
              label="LinkedIn URL"
              value={linkedinUrlComp}
              onChangeText={setLinkedinUrlComp}
              placeholder="https://linkedin.com/company/..."
              keyboardType="url"
            />
            <Input
              label="Twitter URL"
              value={twitterUrlComp}
              onChangeText={setTwitterUrlComp}
              placeholder="https://twitter.com/..."
              keyboardType="url"
            />
            <Input
              label="YouTube URL"
              value={youtubeUrlComp}
              onChangeText={setYoutubeUrlComp}
              placeholder="https://youtube.com/..."
              keyboardType="url"
            />
            <Input
              label="Vimeo URL"
              value={vimeoUrl}
              onChangeText={setVimeoUrl}
              placeholder="https://vimeo.com/..."
              keyboardType="url"
            />
            <Input
              label="IMDb URL"
              value={imdbUrlComp}
              onChangeText={setImdbUrlComp}
              placeholder="https://www.imdb.com/company/..."
              keyboardType="url"
            />

            <Card style={styles.bankCard}>
              <View style={styles.bankCardHeader}>
                <Ionicons name="card-outline" size={20} color={Colors.primary} />
                <Text style={styles.bankCardTitle}>PAN & Bank Details</Text>
              </View>
              <Input
                label="PAN Number"
                value={panNumberComp}
                onChangeText={(t) => setPanNumberComp(t.toUpperCase())}
                placeholder="AAAAA1234A"
                maxLength={10}
              />
              <Input
                label="Bank Account Name"
                value={bankAccountNameComp}
                onChangeText={setBankAccountNameComp}
                placeholder="Account holder name"
              />
              <Input
                label="Bank Account Number"
                value={bankAccountNumberComp}
                onChangeText={setBankAccountNumberComp}
                placeholder="Account number"
                keyboardType="numeric"
              />
              <Input
                label="IFSC Code"
                value={ifscCodeComp}
                onChangeText={(t) => setIfscCodeComp(t.toUpperCase())}
                placeholder="e.g. SBIN0001234"
                maxLength={11}
              />
              <Input
                label="Bank Name"
                value={bankNameComp}
                onChangeText={setBankNameComp}
                placeholder="e.g. State Bank of India"
              />
            </Card>

            <Input
              label={isGstVerified ? 'GST Number (Verified)' : 'GST Number'}
              value={gstNumber}
              onChangeText={isGstVerified ? () => {} : (t) => setGstNumber(t.toUpperCase())}
              editable={!isGstVerified}
              placeholder={isGstVerified ? 'Contact admin to change' : 'e.g. 27ABCDE1234F1Z5'}
              maxLength={15}
              leftIcon="shield-checkmark-outline"
            />
            {!isGstVerified && (
              <Text style={styles.helpText}>
                {gstNumber
                  ? 'GST number will be verified by admin after saving'
                  : 'GST number is optional. Contact admin for verification after submission'}
              </Text>
            )}
            {isGstVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                <Text style={styles.verifiedText}>Verified by Admin</Text>
              </View>
            )}

            <Input
              label="Bio"
              value={bio}
              onChangeText={setBio}
              placeholder="Short bio"
              multiline
            />
            <Input
              label="About Us"
              value={aboutUs}
              onChangeText={setAboutUs}
              placeholder="Tell us about your company"
              multiline
            />

            <Input
              label={isGstVerified ? 'GST Number (Verified)' : 'GST Number'}
              value={gstNumber}
              onChangeText={isGstVerified ? () => {} : (t) => setGstNumber(t.toUpperCase())}
              editable={!isGstVerified}
              placeholder={isGstVerified ? 'Contact admin to change' : 'e.g. 27ABCDE1234F1Z5'}
              maxLength={15}
              leftIcon="shield-checkmark-outline"
            />
            {!isGstVerified && (
              <Text style={styles.helpText}>
                {gstNumber
                  ? 'GST number will be verified by admin after saving'
                  : 'GST number is optional. Contact admin for verification after submission'}
              </Text>
            )}
            {isGstVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                <Text style={styles.verifiedText}>Verified by Admin</Text>
              </View>
            )}

            {/* Change Password Section */}
            <Card style={styles.passwordCard}>
              <View style={styles.passwordCardHeader}>
                <Ionicons name="lock-closed-outline" size={20} color={Colors.primary} />
                <Text style={styles.passwordCardTitle}>Change Password</Text>
              </View>
              <TouchableOpacity
                style={styles.togglePasswordBtn}
                onPress={() => setShowPasswordSection(!showPasswordSection)}
              >
                <Text style={styles.togglePasswordText}>
                  {showPasswordSection ? 'Hide Password Fields' : 'Change Password'}
                </Text>
                <Ionicons
                  name={showPasswordSection ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={Colors.primary}
                />
              </TouchableOpacity>

              {showPasswordSection && (
                <View style={styles.passwordFields}>
                  <Input
                    label="Current Password"
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                  <Input
                    label="New Password"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                  <Input
                    label="Confirm New Password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                  <Button
                    title="Update Password"
                    onPress={handleChangePassword}
                    loading={saving}
                    fullWidth
                  />
                </View>
              )}
            </Card>
          </>
        )}

        {/* Vendor Form */}
        {role === 'vendor' && (
          <>
            <Input
              label="Company Name"
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="Your company name"
            />

            {/* Vendor Type Picker */}
            <View style={styles.pickerContainer}>
              <Text style={styles.pickerLabel}>Vendor Type</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setShowVendorTypePicker(!showVendorTypePicker)}
              >
                <Text
                  style={[
                    styles.pickerText,
                    !vendorCategory && styles.pickerPlaceholder,
                  ]}
                >
                  {vendorCategory || 'Select category'}
                </Text>
                <Ionicons
                  name={showVendorTypePicker ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={Colors.textTertiary}
                />
              </TouchableOpacity>
              {showVendorTypePicker && (
                <View style={styles.pickerDropdown}>
                  <ScrollView
                    nestedScrollEnabled
                    style={styles.pickerScroll}
                    showsVerticalScrollIndicator={true}
                    keyboardShouldPersistTaps="handled"
                  >
                    {VENDOR_CATEGORY_OPTIONS.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        style={[
                          styles.pickerOptionBtn,
                          opt === vendorCategory && styles.pickerOptionSelected,
                        ]}
                        onPress={() => {
                          setVendorCategory(opt);
                          setVendorType(
                            VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE[opt] ?? 'equipment',
                          );
                          setShowVendorTypePicker(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.pickerOption,
                            opt === vendorCategory && styles.pickerOptionTextActive,
                          ]}
                        >
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            <View style={styles.row}>
              <View style={styles.half}>
                <Input
                  label="City"
                  value={locationCity}
                  onChangeText={setLocationCity}
                  placeholder="Mumbai"
                />
              </View>
              <View style={styles.gap} />
              <View style={styles.half}>
                <Input
                  label="State"
                  value={locationState}
                  onChangeText={setLocationState}
                  placeholder="Maharashtra"
                />
              </View>
            </View>

            <Input
              label="Address"
              value={address}
              onChangeText={setAddress}
              placeholder="Office address"
              multiline
            />
            <Input
              label="Website"
              value={website}
              onChangeText={setWebsite}
              placeholder="https://example.com"
              keyboardType="url"
            />
            <Input
              label="Instagram URL"
              value={instagramUrl}
              onChangeText={setInstagramUrl}
              placeholder="https://instagram.com/..."
              keyboardType="url"
            />
            <Input
              label="LinkedIn URL"
              value={linkedinUrlComp}
              onChangeText={setLinkedinUrlComp}
              placeholder="https://linkedin.com/company/..."
              keyboardType="url"
            />
            <Input
              label="Twitter URL"
              value={twitterUrlComp}
              onChangeText={setTwitterUrlComp}
              placeholder="https://twitter.com/..."
              keyboardType="url"
            />
            <Input
              label="YouTube URL"
              value={youtubeUrlComp}
              onChangeText={setYoutubeUrlComp}
              placeholder="https://youtube.com/..."
              keyboardType="url"
            />
            <Input
              label="Vimeo URL"
              value={vimeoUrl}
              onChangeText={setVimeoUrl}
              placeholder="https://vimeo.com/..."
              keyboardType="url"
            />
            <Input
              label="IMDb URL"
              value={imdbUrlComp}
              onChangeText={setImdbUrlComp}
              placeholder="https://www.imdb.com/company/..."
              keyboardType="url"
            />

            <Card style={styles.bankCard}>
              <View style={styles.bankCardHeader}>
                <Ionicons name="card-outline" size={20} color={Colors.primary} />
                <Text style={styles.bankCardTitle}>PAN & Bank Details</Text>
              </View>
              <Input
                label="PAN Number"
                value={panNumberComp}
                onChangeText={(t) => setPanNumberComp(t.toUpperCase())}
                placeholder="AAAAA1234A"
                maxLength={10}
              />
              <Input
                label="Bank Account Name"
                value={bankAccountNameComp}
                onChangeText={setBankAccountNameComp}
                placeholder="Account holder name"
              />
              <Input
                label="Bank Account Number"
                value={bankAccountNumberComp}
                onChangeText={setBankAccountNumberComp}
                placeholder="Account number"
                keyboardType="numeric"
              />
              <Input
                label="IFSC Code"
                value={ifscCodeComp}
                onChangeText={(t) => setIfscCodeComp(t.toUpperCase())}
                placeholder="e.g. SBIN0001234"
                maxLength={11}
              />
              <Input
                label="Bank Name"
                value={bankNameComp}
                onChangeText={setBankNameComp}
                placeholder="e.g. State Bank of India"
              />
            </Card>

            <Input
              label={isGstVerified ? 'GST Number (Verified)' : 'GST Number'}
              value={gstNumber}
              onChangeText={isGstVerified ? () => {} : (t) => setGstNumber(t.toUpperCase())}
              editable={!isGstVerified}
              placeholder={isGstVerified ? 'Contact admin to change' : 'e.g. 27ABCDE1234F1Z5'}
              maxLength={15}
              leftIcon="shield-checkmark-outline"
            />
            {!isGstVerified && (
              <Text style={styles.helpText}>
                {gstNumber
                  ? 'GST number will be verified by admin after saving'
                  : 'GST number is optional. Contact admin for verification after submission'}
              </Text>
            )}
            {isGstVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                <Text style={styles.verifiedText}>Verified by Admin</Text>
              </View>
            )}

            {/* Change Password Section */}
            <Card style={styles.passwordCard}>
              <View style={styles.passwordCardHeader}>
                <Ionicons name="lock-closed-outline" size={20} color={Colors.primary} />
                <Text style={styles.passwordCardTitle}>Change Password</Text>
              </View>
              <TouchableOpacity
                style={styles.togglePasswordBtn}
                onPress={() => setShowPasswordSection(!showPasswordSection)}
              >
                <Text style={styles.togglePasswordText}>
                  {showPasswordSection ? 'Hide Password Fields' : 'Change Password'}
                </Text>
                <Ionicons
                  name={showPasswordSection ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={Colors.primary}
                />
              </TouchableOpacity>

              {showPasswordSection && (
                <View style={styles.passwordFields}>
                  <Input
                    label="Current Password"
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                  <Input
                    label="New Password"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                  <Input
                    label="Confirm New Password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                  <Button
                    title="Update Password"
                    onPress={handleChangePassword}
                    loading={saving}
                    fullWidth
                  />
                </View>
              )}
            </Card>
          </>
        )}

        <View style={styles.saveSection}>
          <Button
            title="Save"
            onPress={handleSave}
            icon="checkmark-outline"
            fullWidth
            loading={saving}
            size="lg"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  content: {
    padding: Spacing.screenPadding,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  changePhotoText: {
    ...Typography.caption,
    color: Colors.primary,
    marginTop: Spacing.sm,
  },
  bankCard: {
    marginTop: Spacing.lg,
    padding: Spacing.lg,
  },
  bankCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  bankCardTitle: {
    ...Typography.captionBold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  passwordCard: {
    marginTop: Spacing.lg,
    padding: Spacing.lg,
  },
  passwordCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  passwordCardTitle: {
    ...Typography.captionBold,
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  togglePasswordBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
  },
  togglePasswordText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: '600',
  },
  passwordFields: {
    gap: Spacing.md,
  },
  row: {
    flexDirection: 'row',
  },
  half: {
    flex: 1,
  },
  gap: {
    width: Spacing.md,
  },
  pickerContainer: {
    marginBottom: Spacing.lg,
  },
  pickerLabel: {
    ...Typography.captionBold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  readOnlyField: {
    marginBottom: Spacing.lg,
  },
  readOnlyLabel: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 11,
  },
  readOnlyValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.background,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  readOnlyValue: {
    ...Typography.body,
    color: Colors.textSecondary,
    flex: 1,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    minHeight: 48,
  },
  pickerText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  pickerPlaceholder: {
    color: Colors.textTertiary,
  },
  pickerDropdown: {
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    maxHeight: 200,
    overflow: 'hidden',
  },
  pickerScroll: {
    // Keeps long lists from painting over the next form fields.
    maxHeight: 200,
  },
  pickerOptionBtn: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  helpText: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  verifiedText: {
    ...Typography.small,
    color: Colors.success,
    fontWeight: '600',
  },
  pickerOptionSelected: {
    backgroundColor: Colors.primaryLight,
  },
  pickerOption: {
    ...Typography.body,
    color: Colors.text,
  },
  pickerOptionTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  skillsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  skillChip: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadiusFull,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  skillChipText: {
    ...Typography.captionBold,
    color: Colors.primary,
  },
  moreSkillsText: {
    ...Typography.captionBold,
    color: Colors.textTertiary,
    alignSelf: 'center',
  },
  genresContainer: {
    maxHeight: 160,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
  },
  genresWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  genreChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  genreChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  genreChipText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  genreChipTextActive: {
    color: Colors.surface,
    fontWeight: '600',
  },
  saveSection: {
    marginTop: Spacing.xl,
  },
});
