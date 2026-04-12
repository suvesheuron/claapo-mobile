import React, { useState, useCallback, useEffect, useRef } from 'react';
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
  RefreshControl,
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
import { getProjects } from '../../api/endpoints/projects';
import type { User, Project } from '../../types/models';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuthStore } from '../../stores/authStore';
import BookingRequestModal from '../bookings/BookingRequestModal';
import ProjectChatStartModal from '../../components/chat/ProjectChatStartModal';
import { useNavigation } from '@react-navigation/native';
import {
  INDIVIDUAL_SKILL_ROLES,
  VENDOR_CATEGORY_OPTIONS,
  BACKEND_VENDOR_TYPE_TO_DEFAULT_CATEGORY,
  VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE,
} from '../../constants/roles';

type SearchTab = 'crew' | 'vendors';

const PAGE_SIZE = 15;

export default function SearchScreen({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<SearchTab>('crew');
  const [results, setResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searched, setSearched] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const userRole = useAuthStore((s) => s.user?.role);

  // Booking modal state
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [bookingTargetUser, setBookingTargetUser] = useState<User | null>(null);
  const [userProjects, setUserProjects] = useState<Project[]>([]);

  // Project chat modal state
  const [projectChatModalVisible, setProjectChatModalVisible] = useState(false);
  const [projectChatTargetUser, setProjectChatTargetUser] = useState<{ userId: string; displayName: string; user?: User } | null>(null);

  const navigationHook = useNavigation<any>();
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Crew filters
  const [skill, setSkill] = useState('');
  const [showSkillPicker, setShowSkillPicker] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [crewStartDate, setCrewStartDate] = useState('');
  const [crewEndDate, setCrewEndDate] = useState('');
  const [showCrewStartDatePicker, setShowCrewStartDatePicker] = useState(false);
  const [showCrewEndDatePicker, setShowCrewEndDatePicker] = useState(false);
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');

  // Vendor filters
  const [vendorType, setVendorType] = useState('');
  const [showVendorTypePicker, setShowVendorTypePicker] = useState(false);
  const [vendorCompanyName, setVendorCompanyName] = useState('');
  const [vendorEquipmentName, setVendorEquipmentName] = useState('');
  const [vendorStartDate, setVendorStartDate] = useState('');
  const [vendorEndDate, setVendorEndDate] = useState('');
  const [showVendorStartDatePicker, setShowVendorStartDatePicker] = useState(false);
  const [showVendorEndDatePicker, setShowVendorEndDatePicker] = useState(false);

  // Debounced auto-search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Only auto-search if at least one filter is set
    const hasFilters = activeTab === 'crew'
      ? (skill || name || city || crewStartDate || budgetMin || budgetMax)
      : (vendorType || vendorCompanyName || city || vendorStartDate);

    if (hasFilters) {
      searchTimeoutRef.current = setTimeout(() => {
        performSearch(1);
      }, 400);
    }

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [skill, name, city, crewStartDate, crewEndDate, budgetMin, budgetMax,
      vendorType, vendorCompanyName, vendorEquipmentName, vendorStartDate, vendorEndDate, activeTab]);

  const performSearch = async (pageNum: number = 1) => {
    if (userRole !== 'company') {
      Alert.alert(
        'Not available',
        'Only company accounts can search crew and vendors.',
      );
      return;
    }

    setLoading(true);
    if (pageNum === 1) setSearched(true);
    try {
      const params: any = {
        page: pageNum,
        limit: PAGE_SIZE,
      };

      if (activeTab === 'crew') {
        if (skill) params.skill = skill;
        if (name) params.name = name;
        if (city) params.city = city;
        if (crewStartDate) params.startDate = crewStartDate;
        if (crewEndDate) params.endDate = crewEndDate;
        if (budgetMin) params.rateMin = parseInt(budgetMin, 10) * 100; // Convert to paise
        if (budgetMax) params.rateMax = parseInt(budgetMax, 10) * 100;

        const data = await searchCrew(params);
        if (pageNum === 1) {
          setResults(data);
        } else {
          setResults(prev => [...prev, ...data]);
        }
        setHasMore(data.length >= PAGE_SIZE);
      } else {
        const backendType = vendorType.trim()
          ? VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE[vendorType as keyof typeof VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE]
          : undefined;

        if (backendType) params.type = backendType;
        if (city) params.city = city;
        if (vendorCompanyName) params.companyName = vendorCompanyName;
        if (vendorEquipmentName) params.equipmentName = vendorEquipmentName;
        if (vendorStartDate) params.startDate = vendorStartDate;
        if (vendorEndDate) params.endDate = vendorEndDate;
        if (budgetMin) params.rateMin = parseInt(budgetMin, 10) * 100;
        if (budgetMax) params.rateMax = parseInt(budgetMax, 10) * 100;

        const data = await searchVendors(params);
        if (pageNum === 1) {
          setResults(data);
        } else {
          setResults(prev => [...prev, ...data]);
        }
        setHasMore(data.length >= PAGE_SIZE);
      }

      setPage(pageNum);
    } catch (err: any) {
      if (pageNum === 1) setResults([]);
      Alert.alert(
        'Search failed',
        err?.payload?.message ?? err?.message ?? 'Unknown error',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    await performSearch(1);
  };

  const handleLoadMore = () => {
    if (hasMore && !loading) {
      performSearch(page + 1);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await performSearch(1);
    setRefreshing(false);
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
    setPage(1);
    setHasMore(true);
    setSkill('');
    setName('');
    setCity('');
    setCrewStartDate('');
    setCrewEndDate('');
    setBudgetMin('');
    setBudgetMax('');
    setVendorType('');
    setShowVendorTypePicker(false);
    setShowSkillPicker(false);
    setVendorCompanyName('');
    setVendorEquipmentName('');
    setVendorStartDate('');
    setVendorEndDate('');
  };

  const handleResetFilters = () => {
    setSkill('');
    setName('');
    setCity('');
    setCrewStartDate('');
    setCrewEndDate('');
    setBudgetMin('');
    setBudgetMax('');
    setVendorType('');
    setVendorCompanyName('');
    setVendorEquipmentName('');
    setVendorStartDate('');
    setVendorEndDate('');
    setResults([]);
    setSearched(false);
    setPage(1);
  };

  // Render the header component (tabs + filters) for the FlatList
  const renderListHeader = () => (
    <>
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
            <View style={styles.filterRow}>
              <View style={styles.filterHalf}>
                <Input
                  value={crewStartDate}
                  onChangeText={setCrewStartDate}
                  placeholder="Available from"
                  leftIcon="calendar-outline"
                  rightIcon="calendar"
                  onRightIconPress={() => setShowCrewStartDatePicker(true)}
                  editable={false}
                />
              </View>
              <View style={styles.filterGap} />
              <View style={styles.filterHalf}>
                <Input
                  value={crewEndDate}
                  onChangeText={setCrewEndDate}
                  placeholder="Available to"
                  leftIcon="calendar-outline"
                  rightIcon="calendar"
                  onRightIconPress={() => setShowCrewEndDatePicker(true)}
                  editable={false}
                />
              </View>
            </View>
            <View style={styles.filterRow}>
              <View style={styles.filterHalf}>
                <Input
                  value={budgetMin}
                  onChangeText={setBudgetMin}
                  placeholder="Budget Min (₹)"
                  leftIcon="cash-outline"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.filterGap} />
              <View style={styles.filterHalf}>
                <Input
                  value={budgetMax}
                  onChangeText={setBudgetMax}
                  placeholder="Budget Max (₹)"
                  leftIcon="cash-outline"
                  keyboardType="numeric"
                />
              </View>
            </View>
            {showCrewStartDatePicker && (
              <DateTimePicker
                value={crewStartDate ? new Date(`${crewStartDate}T00:00:00`) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selectedDate) => {
                  setShowCrewStartDatePicker(false);
                  if (!selectedDate) return;
                  setCrewStartDate(formatDateYmd(selectedDate));
                }}
              />
            )}
            {showCrewEndDatePicker && (
              <DateTimePicker
                value={crewEndDate ? new Date(`${crewEndDate}T00:00:00`) : new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={(event, selectedDate) => {
                  setShowCrewEndDatePicker(false);
                  if (!selectedDate) return;
                  setCrewEndDate(formatDateYmd(selectedDate));
                }}
              />
            )}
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
            <View style={styles.filterRow}>
              <View style={styles.filterHalf}>
                <Input
                  value={budgetMin}
                  onChangeText={setBudgetMin}
                  placeholder="Budget Min (₹)"
                  leftIcon="cash-outline"
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.filterGap} />
              <View style={styles.filterHalf}>
                <Input
                  value={budgetMax}
                  onChangeText={setBudgetMax}
                  placeholder="Budget Max (₹)"
                  leftIcon="cash-outline"
                  keyboardType="numeric"
                />
              </View>
            </View>
          </>
        )}

        {/* Action buttons row */}
        <View style={styles.filterRow}>
          <View style={styles.filterHalf}>
            <Button
              title="Reset"
              onPress={handleResetFilters}
              variant="outline"
              icon="refresh-outline"
              fullWidth
              size="sm"
            />
          </View>
          <View style={styles.filterGap} />
          <View style={styles.filterHalf}>
            <Button
              title="Search"
              onPress={handleSearch}
              icon="search-outline"
              fullWidth
              size="sm"
            />
          </View>
        </View>
      </View>

      {/* Results count header */}
      {searched && results.length > 0 && (
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsCountText}>
            {results.length} result{results.length !== 1 ? 's' : ''} found
          </Text>
          {loading && (
            <ActivityIndicator size="small" color={Colors.primary} />
          )}
        </View>
      )}
    </>
  );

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

  // ── Booking handlers ──────────────────────────────────────────────────

  const handleOpenBookingModal = useCallback(async (user: User) => {
    if (userRole !== 'company') {
      Alert.alert('Not available', 'Only company accounts can send booking requests.');
      return;
    }
    try {
      const projects = await getProjects();
      const activeProjects = projects.filter(
        (p) => p.status === 'active' || p.status === 'open' || p.status === 'draft',
      );
      if (activeProjects.length === 0) {
        Alert.alert('No projects', 'Please create a project first before booking.');
        return;
      }
      setUserProjects(activeProjects);
      setBookingTargetUser(user);
      setBookingModalVisible(true);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to load projects');
    }
  }, [userRole]);

  const handleOpenProjectChat = useCallback((user: User) => {
    const displayName = getName(user);
    setProjectChatTargetUser({ userId: user.id, displayName, user });
    setProjectChatModalVisible(true);
  }, []);

  const handleStartProjectChat = useCallback((projectId: string) => {
    if (!projectChatTargetUser) return;
    setProjectChatModalVisible(false);
    navigation.navigate('ChatScreen', {
      userId: projectChatTargetUser.userId,
      displayName: projectChatTargetUser.displayName,
      role: projectChatTargetUser.user?.role,
      companyName: projectChatTargetUser.user?.individualProfile?.displayName ?? projectChatTargetUser.user?.vendorProfile?.companyName,
      projectId,
    });
    setProjectChatTargetUser(null);
  }, [projectChatTargetUser, navigation]);

  const handleBookingSuccess = useCallback(() => {
    // Refresh search results after booking
    setBookingModalVisible(false);
  }, []);

  const renderCrewItem = ({ item }: { item: User }) => {
    const ind = item.individualProfile;
    const vend = item.vendorProfile;
    const isAvailable = ind?.isAvailable ?? true; // Default to true if not specified
    
    return (
      <Card style={styles.resultCard}>
        {/* Availability status indicator */}
        <View style={[styles.availabilityIndicator, { backgroundColor: isAvailable ? Colors.success : Colors.textTertiary }]}>
          <Text style={styles.availabilityText}>
            {isAvailable ? 'Available' : 'Unavailable'}
          </Text>
        </View>

        <View style={styles.resultRow}>
          <Avatar src={getAvatar(item)} name={getName(item)} size="md" />
          <View style={styles.resultInfo}>
            <TouchableOpacity
              style={styles.resultNameContainer}
              onPress={() =>
                navigation.navigate('OtherUserProfile', {
                  userId: item.id,
                  vendorLocationCity: vend?.locationCity ?? undefined,
                  vendorEquipmentNames: vend?.equipment?.map((eq) => eq.name) ?? [],
                })
              }
              activeOpacity={0.7}
            >
              <Text style={styles.resultName} numberOfLines={1}>
                {getName(item)}
              </Text>
            </TouchableOpacity>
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
        </View>

        {/* Action buttons */}
        {userRole === 'company' && (
          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleOpenBookingModal(item)}
              activeOpacity={0.7}
            >
              <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
              <Text style={styles.actionButtonText}>Book Crew</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.chatActionButton]}
              onPress={() => handleOpenProjectChat(item)}
              activeOpacity={0.7}
            >
              <Ionicons name="chatbubble-outline" size={16} color={Colors.primary} />
              <Text style={styles.actionButtonText}>Chat</Text>
            </TouchableOpacity>
          </View>
        )}
      </Card>
    );
  };

  const renderVendorItem = ({ item }: { item: User }) => {
    const vend = item.vendorProfile;
    return (
      <Card style={styles.resultCard}>
        <View style={styles.resultRow}>
          <Avatar src={getAvatar(item)} name={getName(item)} size="md" />
          <View style={styles.resultInfo}>
            <TouchableOpacity
              style={styles.resultNameContainer}
              onPress={() => navigation.navigate('OtherUserProfile', { userId: item.id })}
              activeOpacity={0.7}
            >
              <Text style={styles.resultName} numberOfLines={1}>
                {getName(item)}
              </Text>
            </TouchableOpacity>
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
        </View>

        {/* Action buttons */}
        {userRole === 'company' && (
          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleOpenBookingModal(item)}
              activeOpacity={0.7}
            >
              <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
              <Text style={styles.actionButtonText}>Book Vendor</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.chatActionButton]}
              onPress={() => handleOpenProjectChat(item)}
              activeOpacity={0.7}
            >
              <Ionicons name="chatbubble-outline" size={16} color={Colors.primary} />
              <Text style={styles.actionButtonText}>Chat</Text>
            </TouchableOpacity>
          </View>
        )}
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Results */}
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={activeTab === 'crew' ? renderCrewItem : renderVendorItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!showVendorTypePicker && !showSkillPicker}
        keyboardShouldPersistTaps="handled"
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
        ListHeaderComponent={renderListHeader}
        ListHeaderComponentStyle={styles.listHeader}
        ListEmptyComponent={
          searched && results.length === 0 && !loading ? (
            <View style={styles.emptyStateContainer}>
              <EmptyState
                icon="search-outline"
                title="No results found"
                subtitle="Try adjusting your search filters"
              />
            </View>
          ) : null
        }
        ListFooterComponent={() => {
          if (loading && results.length > 0) {
            return (
              <View style={styles.loadMoreContainer}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.loadMoreText}>Loading more...</Text>
              </View>
            );
          }
          if (hasMore && results.length > 0) {
            return (
              <TouchableOpacity
                style={styles.loadMoreButton}
                onPress={handleLoadMore}
                activeOpacity={0.7}
              >
                <Text style={styles.loadMoreButtonText}>Load More</Text>
              </TouchableOpacity>
            );
          }
          return null;
        }}
      />

      {/* Booking Request Modal */}
      {bookingTargetUser && (
        <BookingRequestModal
          visible={bookingModalVisible}
          onClose={() => setBookingModalVisible(false)}
          targetUser={bookingTargetUser}
          projects={userProjects}
          isVendor={activeTab === 'vendors'}
          onSuccess={handleBookingSuccess}
        />
      )}

      {/* Project Chat Start Modal */}
      {projectChatTargetUser && (
        <ProjectChatStartModal
          visible={projectChatModalVisible}
          targetLabel={projectChatTargetUser.displayName}
          onClose={() => setProjectChatModalVisible(false)}
          onStartChat={handleStartProjectChat}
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
  listHeader: {
    // No additional styles needed - header scrolls with content
  },
  emptyStateContainer: {
    padding: Spacing.screenPadding,
    paddingTop: Spacing.xxl,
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
  resultNameContainer: {
    flex: 1,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Spacing.borderRadius,
    paddingVertical: Spacing.sm,
  },
  chatActionButton: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  actionButtonText: {
    ...Typography.captionBold,
    color: Colors.primary,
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
  availabilityIndicator: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Spacing.borderRadiusFull,
  },
  availabilityText: {
    ...Typography.tiny,
    color: Colors.surface,
    fontWeight: '700',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  resultsCountText: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  loadMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  loadMoreText: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  loadMoreButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: Spacing.borderRadius,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  loadMoreButtonText: {
    ...Typography.bodyBold,
    color: Colors.primary,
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
