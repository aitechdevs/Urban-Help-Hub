<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class JobLocationTest extends TestCase
{
    use RefreshDatabase;

    public function test_pinned_job_requires_arrival_and_sends_a_single_chat_and_email_alert(): void
    {
        $customer = User::factory()->create(['role' => 'customer', 'status' => 'active', 'phone' => '+14165550101']);
        $helper = User::factory()->create(['role' => 'helper', 'status' => 'active']);
        $category = DB::table('service_categories')->insertGetId(['name' => 'Test', 'slug' => 'test']);
        $task = DB::table('tasks')->insertGetId([
            'customer_id' => $customer->id, 'service_category_id' => $category, 'status' => 'open', 'published_at' => now(), 'currency' => 'CAD',
            'title' => 'Clean the kitchen', 'description' => 'Clean the kitchen after the renovation.',
            'scheduled_date' => today()->toDateString(), 'latitude' => 43.6532, 'longitude' => -79.3832,
        ]);
        $assignment = DB::table('task_assignments')->insertGetId(['task_id' => $task, 'helper_id' => $helper->id, 'status' => 'offered']);

        Storage::fake('local')->put('profile-photos/customer.png', 'test photo');
        DB::table('profiles')->insert(['user_id' => $customer->id, 'profile_photo' => 'profile-photos/customer.png']);
        DB::table('profiles')->insert(['user_id' => $helper->id, 'profile_photo' => 'profile-photos/helper.png',
            'city' => 'Toronto', 'province' => 'ON', 'country' => 'Canada', 'postal_code' => 'M1B 1B1', 'verification_status' => 'verified']);
        DB::table('helper_services')->insert(['user_id' => $helper->id, 'service_category_id' => $category, 'approval_status' => 'approved', 'is_active' => true]);
        Sanctum::actingAs($helper);
        $this->getJson('/api/helper/opportunities')->assertOk()->assertJsonPath('eligibility.ready', false)
            ->assertJsonPath('data.0.task_id', $task)->assertJsonMissingPath('data.0.latitude');
        $this->putJson("/api/helper/opportunities/{$assignment}/accept", ['agreed_fixed_price' => 40])->assertForbidden();
        DB::table('helper_documents')->insert(['user_id' => $helper->id, 'document_type' => 'identity',
            'file_path' => 'id.pdf', 'verification_status' => 'verified', 'is_active' => true]);
        $this->getJson('/api/helper/opportunities')->assertOk()->assertJsonPath('eligibility.ready', true)
            ->assertJsonPath('data.0.latitude', 43.6532)->assertJsonPath('data.0.longitude', -79.3832)
            ->assertJsonPath('data.0.customer_phone', null)->assertJsonPath('data.0.address_line_1', null);
        $this->getJson('/api/profile-photos/'.$customer->id)->assertNotFound();

        DB::table('tasks')->where('id', $task)->update(['status' => 'scheduled']);
        DB::table('task_assignments')->where('id', $assignment)->update(['status' => 'confirmed']);
        $this->get('/api/profile-photos/'.$customer->id)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->getJson('/api/helper/jobs')->assertOk()->assertJsonPath('data.0.customer_phone', null);
        DB::table('tasks')->where('id', $task)->update(['share_phone' => true]);
        $this->getJson('/api/helper/jobs')->assertOk()->assertJsonPath('data.0.customer_phone', '+14165550101');

        $url = "/api/helper/jobs/{$assignment}/start";
        $position = ['latitude' => 43.6532, 'longitude' => -79.3832, 'accuracy' => 20];
        $identity = DB::table('helper_documents')->where('user_id', $helper->id);
        $identity->update(['expires_at' => now()->subDay()->toDateString()]);
        $this->putJson($url, $position)->assertForbidden();
        $identity->update(['expires_at' => null]);
        $this->putJson($url)->assertJsonValidationErrors(['latitude', 'longitude', 'accuracy']);
        $this->putJson($url, [...$position, 'accuracy' => 200])->assertJsonValidationErrors('accuracy');
        $this->putJson($url, [...$position, 'latitude' => 43.66])->assertUnprocessable();
        $this->assertDatabaseHas('tasks', ['id' => $task, 'status' => 'scheduled']);
        $this->assertDatabaseCount('messages', 0);
        $this->assertDatabaseCount('notifications', 0);

        $this->putJson($url, $position)->assertOk();
        $this->putJson($url, $position)->assertConflict();
        $this->assertDatabaseHas('tasks', ['id' => $task, 'status' => 'in_progress']);
        $this->assertDatabaseHas('messages', ['task_id' => $task, 'recipient_id' => $customer->id, 'is_system_message' => true]);
        $this->assertDatabaseHas('notifications', ['user_id' => $customer->id, 'action_url' => "/messages/?task={$task}", 'type' => 'helper_checked_in']);
        $this->assertDatabaseHas('approval_email_outbox', ['user_id' => $customer->id, 'event_type' => 'helper_checked_in', 'status' => 'pending']);
        $this->assertDatabaseCount('messages', 1);
        $this->assertDatabaseCount('notifications', 1);
        $this->assertDatabaseCount('approval_email_outbox', 1);
    }
}
