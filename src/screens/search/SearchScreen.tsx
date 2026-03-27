import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing } from '../../theme';
import Card from '../../components/ui/Card';
import Avatar from '../../components/ui/Avatar';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { searchCrew, searchVendors } from '../../api/endpoints/search';
import type { User } from '../../types/models';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuthStore } from '../../stores/authStore';
import {
  INDIVIDUAL_SKILL_ROLES,
  VENDOR_CATEGORY_OPTIONS,
  BACKEND_VENDOR_TYPE_TO_DEFAULT_CATEGORY,
  VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE,
} from '../../constants/roles';

type SearchTab = 'crew' | 'vendors';

export default function SearchScreen({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<SearchTab>('crew');
  const [results, setResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const userRole = useAuthStore((s) => s.user?.role);

  // Crew filters
  const [skill, setSkill] = useState('');
  const [showSkillPicker, setShowSkillPicker] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');

  // Vendor filters
  const [vendorType, setVendorType] = useState('');
  const [showVendorTypePicker, setShowVendorTypePicker] = useState(false);
  const [vendorCompanyName, setVendorCompanyName] = useState('');
  const [vendorEquipmentName, setVendorEquipmentName] = useState('');
  const [vendorStartDate, setVendorStartDate] = useState('');
  const [vendorEndDate, setVendorEndDate] = useState('');
  const [showVendorStartDatePicker, setShowVendorStartDatePicker] = useState(false);
  const [showVendorEndDatePicker, setShowVendorEndDatePicker] = useState(false);

  const handleSearch = async () => {
    if (userRole !== 'company') {
      Alert.alert(
        'Not available',
        'Only company accounts can search crew and vendors.',
      );
      return;
    }
    setLoading(true);
    setSearched(true);
    try {
      if (activeTab === 'crew') {
        const data = await searchCrew({
          skill: skill.trim() || undefined,
          name: name.trim() || undefined,
          city: city.trim() || undefined,
        });
        setResults(data);
      } else {
        const backendType = vendorType.trim() 
          ? VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE[vendorType as keyof typeof VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE] 
          : undefined;
          
        const data = await searchVendors({
          type: backendType,
          city: city.trim() || undefined,
          companyName: vendorCompanyName.trim() || undefined,
          equipmentName: vendorEquipmentName.trim() || undefined,
          startDate: vendorStartDate.trim() || undefined,
          endDate: vendorEndDate.trim() || undefined,
        });
        setResults(data);
      }
    } catch (err: any) {
      setResults([]);
      Alert.alert(
        'Search failed',
        err?.payload?.message ?? err?.message ?? 'Unknown error',
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDateYmd = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const switchTab = (tab: SearchTab) => {
    setActiveTab(tab);
    setResults([]);
    setSearched(false);
    setSkill('');
    setName('');
    setCity('');
    setVendorType('');
    setShowVendorTypePicker(false);
    setShowSkillPicker(false);
    setVendorCompanyName('');
    setVendorEquipmentName('');
    setVendorStartDate('');
    setVendorEndDate('');
  };

  const getName = (user: User): string => {
    return (
      user.individualProfile?.displayName ??
      user.companyProfile?.companyName ??
      user.vendorProfile?.companyName ??
      user.email
    );
  };

  const getAvatar = (user: User): string | undefined => {
    return (
      user.individualProfile?.avatarKey ??
      user.companyProfile?.logoKey ??
      user.vendorProfile?.logoKey ??
      undefined
    );
  };

  const getCity = (user: User): string | null => {
    return (
      user.individualProfile?.locationCity ??
      user.companyProfile?.locationCity ??
      user.vendorProfile?.locationCity ??
      null
    );
  };

  const renderCrewItem = ({ item }: { item: User }) => {
    const ind = item.individualProfile;
    const vend = item.vendorProfile;
    return (
      <Card
        style={styles.resultCard}
        onPress={() =>
          navigation.navigate('OtherUserProfile', {
            userId: item.id,
            vendorLocationCity: vend?.locationCity ?? undefined,
            vendorEquipmentNames: vend?.equipment?.map((eq) => eq.name) ?? [],
          })
        }
      >
        <View style={styles.resultRow}>
          <Avatar src={getAvatar(item)} name={getName(item)} size="md" />
          <View style={styles.resultInfo}>
            <Text style={styles.resultName} numberOfLines={1}>
              {getName(item)}
            </Text>
            {ind?.skills && ind.skills.length > 0 && (
              <View style={styles.chipsRow}>
                {ind.skills.slice(0, 3).map((s, i) => (
                  <View key={i} style={styles.chip}>
                    <Text style={styles.chipText}>{s}</Text>
                  </View>
                ))}
                {ind.skills.length > 3 && (
                  <Text style={styles.moreChips}>+{ind.skills.length - 3}</Text>
                )}
              </View>
            )}
            <View style={styles.resultMeta}>
              {getCity(item) && (
                <View style={styles.metaItem}>
                  <Ionicons name="location-outline" size={12} color={Colors.textTertiary} />
                  <Text style={styles.metaText}>{getCity(item)}</Text>
                </View>
              )}
              {ind?.dailyBudget && (
                <View style={styles.metaItem}>
                  <Ionicons name="cash-outline" size={12} color={Colors.textTertiary} />
                  <Text style={styles.metaText}>
                    ₹{(ind.dailyBudget / 100).toLocaleString('en-IN')}/day
                  </Text>
                </View>
              )}
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
        </View>
      </Card>
    );
  };

  const renderVendorItem = ({ item }: { item: User }) => {
    const vend = item.vendorProfile;
    return (
      <Card
        style={styles.resultCard}
        onPress={() => navigation.navigate('OtherUserProfile', { userId: item.id })}
      >
        <View style={styles.resultRow}>
          <Avatar src={getAvatar(item)} name={getName(item)} size="md" />
          <View style={styles.resultInfo}>
            <Text style={styles.resultName} numberOfLines={1}>
              {getName(item)}
            </Text>
            {vend?.vendorType && (
              <View style={styles.chipsRow}>
                <View style={styles.chip}>
                  <Text style={styles.chipText}>
                    {BACKEND_VENDOR_TYPE_TO_DEFAULT_CATEGORY[
                      vend.vendorType as keyof typeof BACKEND_VENDOR_TYPE_TO_DEFAULT_CATEGORY
                    ] ?? (vend.vendorType.charAt(0).toUpperCase() + vend.vendorType.slice(1))}
                  </Text>
                </View>
              </View>
            )}
            <View style={styles.resultMeta}>
              {getCity(item) && (
                <View style={styles.metaItem}>
                  <Ionicons name="location-outline" size={12} color={Colors.textTertiary} />
                  <Text style={styles.metaText}>{getCity(item)}</Text>
                </View>
              )}
            </View>
            {!!vend?.equipment?.length && (
              <View style={styles.chipsRow}>
                {vend.equipment.slice(0, 2).map((eq) => (
                  <View key={eq.id} style={styles.chip}>
                    <Text style={styles.chipText}>{eq.name}</Text>
                  </View>
                ))}
                {vend.equipment.length > 2 && (
                  <Text style={styles.moreChips}>+{vend.equipment.length - 2}</Text>
                )}
              </View>
            )}
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Segment Tabs */}
      <View style={styles.segmentBar}>
        <TouchableOpacity
          style={[styles.segment, activeTab === 'crew' && styles.segmentActive]}
          onPress={() => switchTab('crew')}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'crew' && styles.segmentTextActive,
            ]}
          >
            Crew
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segment, activeTab === 'vendors' && styles.segmentActive]}
          onPress={() => switchTab('vendors')}
        >
          <Text
            style={[
              styles.segmentText,
              activeTab === 'vendors' && styles.segmentTextActive,
            ]}
          >
            Vendors
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      <View style={styles.filterSection}>
        {activeTab === 'crew' ? (
          <>
            <View style={styles.filterRow}>
              <View style={[styles.filterHalf, { zIndex: 100 }]}>
                <TouchableOpacity
                  style={[styles.pickerButton, { height: 48, marginBottom: Spacing.sm }]}
                  onPress={() => {
                    setShowVendorTypePicker(false);
                    setShowSkillPicker(true);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="search-outline" size={20} color={Colors.textTertiary} style={{ marginRight: Spacing.sm }} />
                  <Text
                    style={[
                      styles.pickerText,
                      !skill && styles.pickerPlaceholder,
                    ]}
                    numberOfLines={1}
                  >
                    {skill || 'Skill'}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={16}
                    color={Colors.textTertiary}
                  />
                </TouchableOpacity>

                {showSkillPicker && (
                  <Modal
                    transparent
                    visible={showSkillPicker}
                    animationType="fade"
                    onRequestClose={() => setShowSkillPicker(false)}
                  >
                    <Pressable
                      style={styles.pickerModalBackdrop}
                      onPress={() => setShowSkillPicker(false)}
                    >
                      <Pressable style={styles.pickerModalCard}>
                        <ScrollView
                          nestedScrollEnabled
                          showsVerticalScrollIndicator
                          keyboardShouldPersistTaps="handled"
                        >
                          <TouchableOpacity
                            style={styles.pickerOptionBtn}
                            onPress={() => {
                              setSkill('');
                              setShowSkillPicker(false);
                            }}
                          >
                            <Text style={styles.pickerOption}>All skills</Text>
                          </TouchableOpacity>
                          {INDIVIDUAL_SKILL_ROLES.map((opt) => (
                            <TouchableOpacity
                              key={opt}
                              style={[
                                styles.pickerOptionBtn,
                                opt === skill && styles.pickerOptionSelected,
                              ]}
                              onPress={() => {
                                setSkill(opt);
                                setShowSkillPicker(false);
                              }}
                              activeOpacity={0.7}
                            >
                              <Text
                                style={[
                                  styles.pickerOption,
                                  opt === skill && styles.pickerOptionTextActive,
                                ]}
                              >
                                {opt}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                      </Pressable>
                    </Pressable>
                  </Modal>
                )}
              </View>
              <View style={styles.filterGap} />
              <View style={styles.filterHalf}>
                <Input
                  value={city}
                  onChangeText={setCity}
                  placeholder="City"
                  leftIcon="location-outline"
                />
              </View>
            </View>
            <View style={styles.filterRow}>
              <View style={styles.filterHalf}>
                <Input
                  value={name}
                  onChangeText={setName}
                  placeholder="Name (crew/company/email)"
                  leftIcon="person-outline"
                />
              </View>
              <View style={styles.filterGap} />
              <View style={styles.filterHalf} />
            </View>
          </>
        ) : (
          <>
            <View style={styles.filterRow}>
              <View style={styles.filterHalf}>
                <Input
                  value={vendorCompanyName}
                  onChangeText={setVendorCompanyName}
                  placeholder="Vendor company name"
                  leftIcon="business-outline"
                />
              </View>
              <View style={styles.filterGap} />
              <View style={[styles.filterHalf, { zIndex: 100 }]}>
                <TouchableOpacity
                  style={[styles.pickerButton, { height: 48, marginBottom: Spacing.sm }]}
                  onPress={() => {
                    setShowSkillPicker(false);
                    setShowVendorTypePicker(!showVendorTypePicker);
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="construct-outline" size={20} color={Colors.textTertiary} style={{ marginRight: Spacing.sm }} />
                  <Text
                    style={[
                      styles.pickerText,
                      !vendorType && styles.pickerPlaceholder,
                    ]}
                    numberOfLines={1}
                  >
                    {vendorType || 'Vendor Type'}
                  </Text>
                  <Ionicons
                    name={showVendorTypePicker ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={Colors.textTertiary}
                  />
                </TouchableOpacity>
                
                {showVendorTypePicker && (
                  <Modal
                    transparent
                    visible={showVendorTypePicker}
                    animationType="fade"
                    onRequestClose={() => setShowVendorTypePicker(false)}
                  >
                    <Pressable
                      style={styles.pickerModalBackdrop}
                      onPress={() => setShowVendorTypePicker(false)}
                    >
                      <Pressable style={styles.pickerModalCard}>
                      <ScrollView
                        nestedScrollEnabled
                        showsVerticalScrollIndicator
                        keyboardShouldPersistTaps="handled"
                      >
                      <TouchableOpacity
                        style={styles.pickerOptionBtn}
                        onPress={() => {
                          setVendorType('');
                          setShowVendorTypePicker(false);
                        }}
                      >
                        <Text style={styles.pickerOption}>All types</Text>
                      </TouchableOpacity>
                      {VENDOR_CATEGORY_OPTIONS.map((opt) => (
                        <TouchableOpacity
                          key={opt}
                          style={[
                            styles.pickerOptionBtn,
                            opt === vendorType && styles.pickerOptionSelected,
                          ]}
                          onPress={() => {
                            setVendorType(opt);
                            setShowVendorTypePicker(false);
                          }}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.pickerOption,
                              opt === vendorType && styles.pickerOptionTextActive,
                            ]}
                          >
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      </ScrollView>
                      </Pressable>
                    </Pressable>
                  </Modal>
                )}
              </View>
            </View>
            <View style={[styles.filterRow, { zIndex: 1 }]}>
              <View style={styles.filterHalf}>
                <Input
                  value={vendorEquipmentName}
                  onChangeText={setVendorEquipmentName}
                  placeholder="Camera / Equipment name"
                  leftIcon="camera-outline"
                />
              </View>
              <View style={styles.filterGap} />
              <View style={styles.filterHalf}>
                <Input
                  value={city}
                  onChangeText={setCity}
                  placeholder="City"
                  leftIcon="location-outline"
                />
              </View>
            </View>
            <View style={styles.filterRow}>
              <View style={styles.filterHalf}>
                <Input
                  value={vendorStartDate}
                  onChangeText={setVendorStartDate}
                  placeholder="Available from"
                  leftIcon="calendar-outline"
                  rightIcon="calendar"
                  onRightIconPress={() => setShowVendorStartDatePicker(true)}
                  editable={false}
                />
              </View>
              <View style={styles.filterGap} />
              <View style={styles.filterHalf}>
                <Input
                  value={vendorEndDate}
                  onChangeText={setVendorEndDate}
                  placeholder="Available to"
                  leftIcon="calendar-outline"
                  rightIcon="calendar"
                  onRightIconPress={() => setShowVendorEndDatePicker(true)}
                  editable={false}
                />
              </View>
            </View>
            {showVendorStartDatePicker && (
              <DateTimePicker
                value={vendorStartDate ? new Date(`${vendorStartDate}T00:00:00`) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selectedDate) => {
                  setShowVendorStartDatePicker(false);
                  if (!selectedDate) return;
                  setVendorStartDate(formatDateYmd(selectedDate));
                }}
              />
            )}
            {showVendorEndDatePicker && (
              <DateTimePicker
                value={vendorEndDate ? new Date(`${vendorEndDate}T00:00:00`) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selectedDate) => {
                  setShowVendorEndDatePicker(false);
                  if (!selectedDate) return;
                  setVendorEndDate(formatDateYmd(selectedDate));
                }}
              />
            )}
          </>
        )}
        <Button
          title="Search"
          onPress={handleSearch}
          icon="search-outline"
          fullWidth
          size="sm"
        />
      </View>

      {/* Results */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : searched && results.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title="No results found"
          subtitle="Try adjusting your search filters"
        />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={activeTab === 'crew' ? renderCrewItem : renderVendorItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!showVendorTypePicker}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  segmentBar: {
    flexDirection: 'row',
    marginHorizontal: Spacing.screenPadding,
    marginTop: Spacing.md,
    backgroundColor: Colors.borderLight,
    borderRadius: Spacing.borderRadius,
    padding: 3,
  },
  segment: {
    flex: 1,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderRadius: Spacing.borderRadius - 2,
  },
  segmentActive: {
    backgroundColor: Colors.surface,
  },
  segmentText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.primary,
  },
  filterSection: {
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
  },
  filterHalf: {
    flex: 1,
  },
  filterGap: {
    width: Spacing.sm,
  },
  list: {
    padding: Spacing.screenPadding,
    paddingBottom: 90,
  },
  resultCard: {
    marginBottom: Spacing.md,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  resultName: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },
  chip: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Spacing.borderRadiusFull,
  },
  chipText: {
    ...Typography.small,
    color: Colors.primary,
    fontWeight: '600',
  },
  moreChips: {
    ...Typography.small,
    color: Colors.textTertiary,
    alignSelf: 'center',
  },
  resultMeta: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metaText: {
    ...Typography.small,
    color: Colors.textTertiary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
  },
  pickerText: {
    ...Typography.body,
    color: Colors.text,
    flex: 1,
  },
  pickerPlaceholder: {
    color: Colors.textTertiary,
  },
  pickerDropdownAbsolute: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    zIndex: 1000,
    elevation: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    overflow: 'hidden',
  },
  pickerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenPadding,
  },
  pickerModalCard: {
    maxHeight: 360,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  pickerOptionBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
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
});
