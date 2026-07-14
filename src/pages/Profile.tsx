import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useProfile, useUpdateProfile, useJobPreferences, useUpdateJobPreferences } from '@/hooks/useProfile';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full Time' },
  { value: 'part_time', label: 'Part Time' },
  { value: 'contract', label: 'Contract' },
  { value: 'temporary', label: 'Temporary' },
  { value: 'internship', label: 'Internship' },
];

const WORK_LOCATIONS = [
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'onsite', label: 'On-site' },
];

export default function Profile() {
  const { toast } = useToast();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const { data: preferences, isLoading: prefsLoading } = useJobPreferences();
  const updateProfile = useUpdateProfile();
  const updatePreferences = useUpdateJobPreferences();

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('');
  const [yearsExperience, setYearsExperience] = useState('');

  // Preferences form state
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [salaryUnit, setSalaryUnit] = useState('yearly');
  const [employmentTypes, setEmploymentTypes] = useState<string[]>(['full_time']);
  const [workLocations, setWorkLocations] = useState<string[]>(['remote', 'hybrid', 'onsite']);
  const [willingToRelocate, setWillingToRelocate] = useState(false);
  const [needsVisaSponsorship, setNeedsVisaSponsorship] = useState(false);

  // Initialize form with data when loaded
  const [profileInitialized, setProfileInitialized] = useState(false);
  const [prefsInitialized, setPrefsInitialized] = useState(false);

  useEffect(() => {
    if (profile && !profileInitialized) {
      setFullName(profile.full_name || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setCountry(profile.country || '');
      setYearsExperience(profile.years_of_experience?.toString() || '');
      setProfileInitialized(true);
    }
  }, [profile, profileInitialized]);

  useEffect(() => {
    if (preferences && !prefsInitialized) {
      setSalaryMin(preferences.salary_min?.toString() || '');
      setSalaryMax(preferences.salary_max?.toString() || '');
      setSalaryUnit(preferences.salary_unit || 'yearly');
      setEmploymentTypes(preferences.employment_types || ['full_time']);
      setWorkLocations(preferences.work_locations || ['remote', 'hybrid', 'onsite']);
      setWillingToRelocate(preferences.willing_to_relocate || false);
      setNeedsVisaSponsorship(preferences.needs_visa_sponsorship || false);
      setPrefsInitialized(true);
    }
  }, [preferences, prefsInitialized]);

  const handleSaveProfile = async () => {
    try {
      await updateProfile.mutateAsync({
        full_name: fullName || null,
        phone: phone || null,
        address: address || null,
        country: country || null,
        years_of_experience: yearsExperience ? parseInt(yearsExperience) : null,
      });
      toast({
        title: 'Profile saved',
        description: 'Your profile has been updated',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to save',
        description: error instanceof Error ? error.message : 'Failed to save profile',
      });
    }
  };

  const handleSavePreferences = async () => {
    try {
      await updatePreferences.mutateAsync({
        salary_min: salaryMin ? parseInt(salaryMin) : null,
        salary_max: salaryMax ? parseInt(salaryMax) : null,
        salary_unit: salaryUnit as 'hourly' | 'monthly' | 'yearly',
        employment_types: employmentTypes as ('full_time' | 'part_time' | 'contract' | 'temporary' | 'internship')[],
        work_locations: workLocations as ('remote' | 'hybrid' | 'onsite')[],
        willing_to_relocate: willingToRelocate,
        needs_visa_sponsorship: needsVisaSponsorship,
      });
      toast({
        title: 'Preferences saved',
        description: 'Your job preferences have been updated',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Failed to save',
        description: error instanceof Error ? error.message : 'Failed to save preferences',
      });
    }
  };

  const toggleEmploymentType = (type: string) => {
    setEmploymentTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const toggleWorkLocation = (location: string) => {
    setWorkLocations((prev) =>
      prev.includes(location) ? prev.filter((l) => l !== location) : [...prev, location]
    );
  };

  if (profileLoading || prefsLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-3xl font-bold">Profile</h1>
          <p className="text-muted-foreground mt-1">
            Manage your personal information and job preferences
          </p>
        </div>

        {/* Personal Information */}
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>
              This information will be used to fill out job applications
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="John Doe"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  value={profile?.email || ''}
                  disabled
                  className="bg-muted"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="yearsExperience">Years of Experience</Label>
                <Input
                  id="yearsExperience"
                  type="number"
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  placeholder="5"
                  min="0"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Main St, City, State"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="United States"
              />
            </div>

            <Button onClick={handleSaveProfile} disabled={updateProfile.isPending}>
              {updateProfile.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Save className="mr-2 h-4 w-4" />
              Save Profile
            </Button>
          </CardContent>
        </Card>

        {/* Job Preferences */}
        <Card>
          <CardHeader>
            <CardTitle>Job Preferences</CardTitle>
            <CardDescription>
              These preferences help us find the best job matches for you
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Salary */}
            <div className="space-y-4">
              <Label>Salary Expectations</Label>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="salaryMin" className="text-sm text-muted-foreground">
                    Minimum
                  </Label>
                  <Input
                    id="salaryMin"
                    type="number"
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    placeholder="50000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salaryMax" className="text-sm text-muted-foreground">
                    Maximum
                  </Label>
                  <Input
                    id="salaryMax"
                    type="number"
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    placeholder="100000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salaryUnit" className="text-sm text-muted-foreground">
                    Per
                  </Label>
                  <Select value={salaryUnit} onValueChange={setSalaryUnit}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">Hour</SelectItem>
                      <SelectItem value="monthly">Month</SelectItem>
                      <SelectItem value="yearly">Year</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Employment Types */}
            <div className="space-y-3">
              <Label>Employment Types</Label>
              <div className="grid gap-2 sm:grid-cols-3">
                {EMPLOYMENT_TYPES.map((type) => (
                  <div key={type.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={type.value}
                      checked={employmentTypes.includes(type.value)}
                      onCheckedChange={() => toggleEmploymentType(type.value)}
                    />
                    <Label htmlFor={type.value} className="font-normal">
                      {type.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            {/* Work Locations */}
            <div className="space-y-3">
              <Label>Work Location Preferences</Label>
              <div className="grid gap-2 sm:grid-cols-3">
                {WORK_LOCATIONS.map((loc) => (
                  <div key={loc.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={loc.value}
                      checked={workLocations.includes(loc.value)}
                      onCheckedChange={() => toggleWorkLocation(loc.value)}
                    />
                    <Label htmlFor={loc.value} className="font-normal">
                      {loc.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            {/* Other Options */}
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="relocate"
                  checked={willingToRelocate}
                  onCheckedChange={(checked) => setWillingToRelocate(checked === true)}
                />
                <Label htmlFor="relocate" className="font-normal">
                  Willing to relocate
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="visa"
                  checked={needsVisaSponsorship}
                  onCheckedChange={(checked) => setNeedsVisaSponsorship(checked === true)}
                />
                <Label htmlFor="visa" className="font-normal">
                  Need visa sponsorship
                </Label>
              </div>
            </div>

            <Button onClick={handleSavePreferences} disabled={updatePreferences.isPending}>
              {updatePreferences.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Save className="mr-2 h-4 w-4" />
              Save Preferences
            </Button>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
